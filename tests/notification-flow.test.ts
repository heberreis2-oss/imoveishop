import assert from "node:assert/strict";
import test from "node:test";
import { MemorySafeLogger } from "../src/lib/crm-integration/logger.ts";
import { InMemoryCrmLeadRepository } from "../src/lib/crm-integration/memory.ts";
import { createNotificationDispatcher, InMemoryNotificationOutbox, NotificationAwareCrmLeadRepository, type NotificationOutbox } from "../src/lib/crm-integration/notification-flow.ts";
import type { LeadIntegrationInput, VerifiedRequestMetadata } from "../src/lib/crm-integration/types.ts";

const NOW = Date.UTC(2026, 11, 11, 20, 0, 0);
const input: LeadIntegrationInput = {
  request_id: "10000000-0000-4000-8000-000000000001",
  occurred_at: new Date(NOW).toISOString(),
  source: { system: "heber-reis-imoveis", channel: "property-contact", campaign: null },
  contact: { name: "Pessoa Telegram Fictícia", phone: "+5544999990001", email: "telegram@example.invalid" },
  interest: {
    property_id: "20000000-0000-4000-8000-000000000002", property_reference: "FICTICIO-TG-01",
    property_url: "https://example.invalid/imoveis/ficticio", message: "Mensagem fictícia.\n[Contexto comercial]\nFinalidade: visit"
  },
  privacy: { consent: true, consent_text_version: "commercial-lead-v1" }
};
const metadata: VerifiedRequestMetadata = {
  keyId: "test", nonce: "30000000-0000-4000-8000-000000000003",
  idempotencyKey: "40000000-0000-4000-8000-000000000004", payloadHash: "a".repeat(64), receivedAt: NOW
};

test("novo lead agenda uma vez; replay e recorrência não geram novo alerta", async () => {
  const crm = new InMemoryCrmLeadRepository("pepper-ficticio");
  const outbox = new InMemoryNotificationOutbox();
  const repository = new NotificationAwareCrmLeadRepository({ crm, outbox, logger: new MemorySafeLogger(), now: () => NOW });
  const created = await repository.processLead(input, metadata);
  const replayed = await repository.processLead(input, metadata);
  const recurring = await repository.processLead({ ...input, request_id: "50000000-0000-4000-8000-000000000005" }, {
    ...metadata, idempotencyKey: "60000000-0000-4000-8000-000000000006", payloadHash: "b".repeat(64)
  });
  assert.deepEqual([created.kind, replayed.kind, recurring.kind], ["created", "replayed", "interest_recorded"]);
  assert.equal(outbox.snapshot().length, 1);
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 1, notifications: 1, idempotency: 2 });
});

test("falha e timeout mantêm o lead, agendam retry e podem terminar em entrega", async () => {
  let now = NOW;
  let mode: "failure" | "timeout" | "success" = "failure";
  const crm = new InMemoryCrmLeadRepository("pepper-ficticio");
  const outbox = new InMemoryNotificationOutbox();
  const logger = new MemorySafeLogger();
  const repository = new NotificationAwareCrmLeadRepository({ crm, outbox, logger, now: () => now });
  await repository.processLead(input, metadata);
  const dispatch = createNotificationDispatcher({
    outbox, logger, now: () => now, timeoutMs: 5, maxAttempts: 4,
    sender: { send: async (_payload, signal) => {
      if (mode === "failure") throw new Error("indisponibilidade simulada");
      if (mode === "timeout") await new Promise<void>((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("timeout", "AbortError")), { once: true }));
    } }
  });
  await dispatch();
  assert.equal(outbox.snapshot()[0].state, "retry_scheduled");
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
  now += 1_000; mode = "timeout"; await dispatch();
  assert.equal(outbox.snapshot()[0].lastErrorClass, "timeout");
  now += 2_000; mode = "success"; await dispatch();
  assert.equal(outbox.snapshot()[0].state, "delivered");
  assert.equal(outbox.snapshot()[0].attempts, 3);
  const serialized = JSON.stringify(logger.events);
  assert.doesNotMatch(serialized, /Pessoa Telegram|99990001|telegram@example|Mensagem fictícia/u);
});

test("reconciliação recupera entrega interrompida e limite envia evento para falha controlada", async () => {
  let now = NOW;
  const outbox = new InMemoryNotificationOutbox();
  await outbox.enqueue(input.request_id, {
    requestId: input.request_id, leadId: "70000000-0000-4000-8000-000000000007", name: input.contact.name,
    phone: input.contact.phone ?? null, origin: "Heber Reis Imóveis", propertyReference: input.interest.property_reference,
    purpose: "visit", message: input.interest.message
  }, now);
  await outbox.claimDue(now, 1);
  assert.equal(outbox.snapshot()[0].state, "delivering");
  assert.equal(await outbox.reconcile(now), 1);
  assert.equal(outbox.snapshot()[0].state, "retry_scheduled");
  const dispatch = createNotificationDispatcher({
    outbox, logger: new MemorySafeLogger(), now: () => now, maxAttempts: 2,
    sender: { send: async () => { throw new Error("falha simulada"); } }
  });
  await dispatch(); now += 2_000; await dispatch();
  assert.equal(outbox.snapshot()[0].state, "failed");
  assert.equal(outbox.snapshot()[0].attempts, 2);
});

test("falha da outbox não desfaz lead já aceito nem vaza dados no log", async () => {
  const logger = new MemorySafeLogger();
  const unavailableOutbox: NotificationOutbox = {
    enqueue: async () => { throw new Error("outbox indisponível"); }, claimDue: async () => [],
    markDelivered: async () => undefined, markRetry: async () => undefined, markFailed: async () => undefined, reconcile: async () => 0
  };
  const crm = new InMemoryCrmLeadRepository("pepper-ficticio");
  const repository = new NotificationAwareCrmLeadRepository({ crm, outbox: unavailableOutbox, logger, now: () => NOW });
  const result = await repository.processLead(input, metadata);
  assert.equal(result.kind, "created");
  assert.equal(result.notificationScheduled, false);
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
  assert.doesNotMatch(JSON.stringify(logger.events), /Pessoa Telegram|99990001|telegram@example/u);
});

test("replay repara evento ausente sem duplicar notificação existente", async () => {
  const persistent = new InMemoryNotificationOutbox();
  let first = true;
  const recoverable: NotificationOutbox = {
    enqueue: async (...args) => { if (first) { first = false; throw new Error("falha transitória"); } return persistent.enqueue(...args); },
    claimDue: (...args) => persistent.claimDue(...args), markDelivered: (...args) => persistent.markDelivered(...args),
    markRetry: (...args) => persistent.markRetry(...args), markFailed: (...args) => persistent.markFailed(...args),
    reconcile: (...args) => persistent.reconcile(...args)
  };
  const crm = new InMemoryCrmLeadRepository("pepper-ficticio");
  const repository = new NotificationAwareCrmLeadRepository({ crm, outbox: recoverable, logger: new MemorySafeLogger(), now: () => NOW });
  assert.equal((await repository.processLead(input, metadata)).notificationScheduled, false);
  assert.equal(persistent.snapshot().length, 0);
  assert.equal((await repository.processLead(input, metadata)).kind, "replayed");
  assert.equal(persistent.snapshot().length, 1);
  await repository.processLead(input, metadata);
  assert.equal(persistent.snapshot().length, 1);
});
