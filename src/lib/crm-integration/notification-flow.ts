import type { CrmLeadRepository, CrmWriteResult, LeadIntegrationInput, SafeLogger, VerifiedRequestMetadata } from "./types.ts";

export type NotificationState = "pending" | "delivering" | "retry_scheduled" | "delivered" | "failed";

export type LeadNotificationPayload = {
  requestId: string;
  leadId: string;
  name: string;
  phone: string | null;
  origin: "Heber Reis Imóveis";
  propertyReference: string | null;
  purpose: string | null;
  message: string | null;
};

export type NotificationRecord = {
  eventId: string;
  payload: LeadNotificationPayload;
  state: NotificationState;
  attempts: number;
  nextAttemptAt: number;
  lastErrorClass: string | null;
  deliveredAt: number | null;
};

export interface NotificationOutbox {
  enqueue(eventId: string, payload: LeadNotificationPayload, now: number): Promise<boolean>;
  claimDue(now: number, limit: number): Promise<NotificationRecord[]>;
  markDelivered(eventId: string, now: number): Promise<void>;
  markRetry(eventId: string, nextAttemptAt: number, errorClass: string): Promise<void>;
  markFailed(eventId: string, errorClass: string): Promise<void>;
  reconcile(now: number): Promise<number>;
}

export interface TelegramNotificationSender {
  send(payload: LeadNotificationPayload, signal: AbortSignal): Promise<void>;
}

function purposeFromMessage(message: string | null) {
  return message?.match(/(?:^|\n)Finalidade:\s*([^\r\n]+)/u)?.[1]?.trim() || null;
}

export class NotificationAwareCrmLeadRepository implements CrmLeadRepository {
  private readonly crm: CrmLeadRepository;
  private readonly outbox: NotificationOutbox;
  private readonly logger: SafeLogger;
  private readonly now: () => number;

  constructor(input: { crm: CrmLeadRepository; outbox: NotificationOutbox; logger: SafeLogger; now?: () => number }) {
    this.crm = input.crm;
    this.outbox = input.outbox;
    this.logger = input.logger;
    this.now = input.now ?? Date.now;
  }

  async processLead(input: LeadIntegrationInput, metadata: VerifiedRequestMetadata): Promise<CrmWriteResult> {
    const result = await this.crm.processLead(input, metadata);
    if (result.kind === "interest_recorded") return { ...result, notificationScheduled: false };
    try {
      const inserted = await this.outbox.enqueue(input.request_id, {
        requestId: input.request_id,
        leadId: result.leadId,
        name: input.contact.name,
        phone: input.contact.phone ?? null,
        origin: "Heber Reis Imóveis",
        propertyReference: input.interest.property_reference,
        purpose: purposeFromMessage(input.interest.message),
        message: input.interest.message
      }, this.now());
      return { ...result, notificationScheduled: result.kind === "created" && inserted };
    } catch {
      this.logger.error({ event: "notification_enqueue_failed", requestId: input.request_id, errorClass: "outbox_unavailable" });
      return { ...result, notificationScheduled: false };
    }
  }
}

export class InMemoryNotificationOutbox implements NotificationOutbox {
  private readonly records = new Map<string, NotificationRecord>();

  async enqueue(eventId: string, payload: LeadNotificationPayload, now: number) {
    if (this.records.has(eventId)) return false;
    this.records.set(eventId, { eventId, payload: structuredClone(payload), state: "pending", attempts: 0, nextAttemptAt: now, lastErrorClass: null, deliveredAt: null });
    return true;
  }

  async claimDue(now: number, limit: number) {
    const due = [...this.records.values()]
      .filter((record) => ["pending", "retry_scheduled"].includes(record.state) && record.nextAttemptAt <= now)
      .sort((left, right) => left.nextAttemptAt - right.nextAttemptAt)
      .slice(0, limit);
    for (const record of due) { record.state = "delivering"; record.attempts++; }
    return structuredClone(due);
  }

  async markDelivered(eventId: string, now: number) {
    const record = this.require(eventId); record.state = "delivered"; record.deliveredAt = now; record.lastErrorClass = null;
  }

  async markRetry(eventId: string, nextAttemptAt: number, errorClass: string) {
    const record = this.require(eventId); record.state = "retry_scheduled"; record.nextAttemptAt = nextAttemptAt; record.lastErrorClass = errorClass;
  }

  async markFailed(eventId: string, errorClass: string) {
    const record = this.require(eventId); record.state = "failed"; record.lastErrorClass = errorClass;
  }

  async reconcile(now: number) {
    let count = 0;
    for (const record of this.records.values()) {
      if (record.state === "delivering") { record.state = "retry_scheduled"; record.nextAttemptAt = now; record.lastErrorClass = "interrupted_delivery"; count++; }
    }
    return count;
  }

  snapshot() { return structuredClone([...this.records.values()]); }

  private require(eventId: string) {
    const record = this.records.get(eventId); if (!record) throw new Error("notification_event_not_found"); return record;
  }
}

export function createNotificationDispatcher(input: {
  outbox: NotificationOutbox;
  sender: TelegramNotificationSender;
  logger: SafeLogger;
  now?: () => number;
  timeoutMs?: number;
  maxAttempts?: number;
}) {
  const now = input.now ?? Date.now;
  const timeoutMs = input.timeoutMs ?? 5_000;
  const maxAttempts = input.maxAttempts ?? 4;
  return async function dispatch(limit = 20) {
    const records = await input.outbox.claimDue(now(), limit);
    for (const record of records) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        await input.sender.send(record.payload, controller.signal);
        await input.outbox.markDelivered(record.eventId, now());
        input.logger.info({ event: "notification_delivered", requestId: record.payload.requestId, attempt: record.attempts, status: "delivered" });
      } catch (error) {
        const errorClass = controller.signal.aborted ? "timeout" : error instanceof Error ? error.name : "delivery_error";
        if (record.attempts >= maxAttempts) {
          await input.outbox.markFailed(record.eventId, errorClass);
          input.logger.error({ event: "notification_failed", requestId: record.payload.requestId, attempt: record.attempts, errorClass });
        } else {
          const delay = Math.min(60_000, 1_000 * 2 ** (record.attempts - 1));
          await input.outbox.markRetry(record.eventId, now() + delay, errorClass);
          input.logger.warn({ event: "notification_retry_scheduled", requestId: record.payload.requestId, attempt: record.attempts, errorClass });
        }
      } finally {
        clearTimeout(timeout);
      }
    }
    return records.length;
  };
}
