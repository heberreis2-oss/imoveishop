import { contactFingerprint } from "./crypto.ts";
import type {
  CrmLeadRepository,
  CrmWriteResult,
  LeadIntegrationInput,
  LeadRateLimiter,
  ReplayProtectionRepository,
  VerifiedRequestMetadata
} from "./types.ts";

type StoredResult = { payloadHash: string; result: CrmWriteResult };

export class InMemoryReplayProtection implements ReplayProtectionRepository {
  private readonly nonces = new Map<string, number>();

  async claimNonce(keyId: string, nonce: string, now: number, expiresAt: number) {
    for (const [key, expiry] of this.nonces) if (expiry <= now) this.nonces.delete(key);
    const key = `${keyId}:${nonce}`;
    if (this.nonces.has(key)) return false;
    this.nonces.set(key, expiresAt);
    return true;
  }
}

export class InMemoryRateLimiter implements LeadRateLimiter {
  private readonly attempts = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(limit = 3, windowMs = 60 * 60 * 1_000) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  async consume(input: { keyId: string; contactFingerprint: string; now: number }) {
    const key = `${input.keyId}:${input.contactFingerprint}`;
    const active = (this.attempts.get(key) ?? []).filter((timestamp) => timestamp > input.now - this.windowMs);
    if (active.length >= this.limit) {
      return { allowed: false as const, retryAfterSeconds: Math.max(1, Math.ceil((active[0] + this.windowMs - input.now) / 1_000)) };
    }
    active.push(input.now);
    this.attempts.set(key, active);
    return { allowed: true as const };
  }
}

export class InMemoryCrmLeadRepository implements CrmLeadRepository {
  private readonly idempotency = new Map<string, StoredResult>();
  private readonly phoneOwners = new Map<string, string>();
  private readonly emailOwners = new Map<string, string>();
  private readonly history: Array<{ leadId: string; requestId: string }> = [];
  private notificationCount = 0;
  private leadSequence = 0;
  private queue: Promise<void> = Promise.resolve();
  private readonly fingerprintPepper: string;

  constructor(fingerprintPepper = "local-fictitious-pepper") {
    this.fingerprintPepper = fingerprintPepper;
  }

  async processLead(input: LeadIntegrationInput, metadata: VerifiedRequestMetadata): Promise<CrmWriteResult> {
    let output!: CrmWriteResult;
    const previous = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    try {
      const stored = this.idempotency.get(metadata.idempotencyKey);
      if (stored) {
        if (stored.payloadHash !== metadata.payloadHash) throw new IdentityRepositoryError("idempotency_conflict");
        output = { ...stored.result, kind: "replayed", notificationScheduled: false };
        return output;
      }

      const phoneKey = input.contact.phone ? await contactFingerprint(this.fingerprintPepper, input.contact.phone) : undefined;
      const emailKey = input.contact.email ? await contactFingerprint(this.fingerprintPepper, undefined, input.contact.email) : undefined;
      const phoneOwner = phoneKey ? this.phoneOwners.get(phoneKey) : undefined;
      const emailOwner = emailKey ? this.emailOwners.get(emailKey) : undefined;
      if (phoneOwner && emailOwner && phoneOwner !== emailOwner) throw new IdentityRepositoryError("identity_conflict");

      const existing = phoneOwner ?? emailOwner;
      const leadId = existing ?? `local-fictitious-lead-${++this.leadSequence}`;
      if (phoneKey) this.phoneOwners.set(phoneKey, leadId);
      if (emailKey) this.emailOwners.set(emailKey, leadId);
      if (existing) this.history.push({ leadId, requestId: input.request_id });
      if (!existing) this.notificationCount++;
      output = { kind: existing ? "interest_recorded" : "created", leadId, notificationScheduled: !existing };
      this.idempotency.set(metadata.idempotencyKey, { payloadHash: metadata.payloadHash, result: output });
      return output;
    } finally {
      release();
    }
  }

  snapshot() {
    return { leads: this.leadSequence, history: this.history.length, notifications: this.notificationCount, idempotency: this.idempotency.size };
  }
}

export class IdentityRepositoryError extends Error {
  readonly code: "idempotency_conflict" | "identity_conflict";

  constructor(code: "idempotency_conflict" | "identity_conflict") {
    super(code);
    this.code = code;
    this.name = "IdentityRepositoryError";
  }
}
