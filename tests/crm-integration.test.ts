import assert from "node:assert/strict";
import test from "node:test";
import { HttpCrmLeadAdapter, isCrmIntegrationEnabled } from "../src/lib/crm-integration/client.ts";
import { signLeadRequest } from "../src/lib/crm-integration/crypto.ts";
import { MemorySafeLogger } from "../src/lib/crm-integration/logger.ts";
import { InMemoryCrmLeadRepository, InMemoryRateLimiter, InMemoryReplayProtection } from "../src/lib/crm-integration/memory.ts";
import { createSiteLeadService } from "../src/lib/crm-integration/site-service.ts";
import { CRM_FUNCTION_PATH, type LeadIntegrationInput } from "../src/lib/crm-integration/types.ts";
import { normalizeBrazilianPhone, normalizeEmail, parseLeadIntegrationInput } from "../src/lib/crm-integration/validation.ts";
import { createHeberReisReceiveLeadFunction } from "../supabase/functions/heber_reis_receive_lead/index.ts";

const NOW = Date.UTC(2026, 11, 11, 15, 0, 0);
const SECRET = "fictitious-local-secret-with-at-least-256-bits-of-test-material";
const KEY_ID = "heber-local-test-v1";
const ENDPOINT = `http://localhost${CRM_FUNCTION_PATH}`;

const baseLead: LeadIntegrationInput = {
  request_id: "10000000-0000-4000-8000-000000000001",
  occurred_at: new Date(NOW).toISOString(),
  source: { system: "heber-reis-imoveis", channel: "property-contact", campaign: null },
  contact: { name: "Pessoa Fictícia", phone: "+5544999999999", email: "pessoa.ficticia@example.invalid" },
  interest: {
    property_id: "20000000-0000-4000-8000-000000000002",
    property_reference: "IMOVEL-FICTICIO",
    property_url: "https://example.invalid/imoveis/imovel-ficticio",
    message: "Interesse fictício."
  },
  privacy: { consent: true, consent_text_version: "lead-v1" }
};

function uuid(sequence: number) {
  return `30000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`;
}

function setup(rateLimit = 10) {
  const crm = new InMemoryCrmLeadRepository("fictitious-fingerprint-pepper");
  const logger = new MemorySafeLogger();
  const handler = createHeberReisReceiveLeadFunction({
    keys: { getSecret: async (keyId) => keyId === KEY_ID ? SECRET : null },
    replay: new InMemoryReplayProtection(),
    rateLimiter: new InMemoryRateLimiter(rateLimit),
    crm,
    logger,
    fingerprintPepper: "another-fictitious-fingerprint-pepper",
    now: () => NOW
  });
  return { crm, logger, handler };
}

async function signedRequest(input: LeadIntegrationInput, options: {
  nonce?: string;
  idempotencyKey?: string;
  timestamp?: number;
  secret?: string;
  body?: string;
} = {}) {
  const body = options.body ?? JSON.stringify(input);
  const timestamp = String(Math.floor((options.timestamp ?? NOW) / 1_000));
  const nonce = options.nonce ?? uuid(1);
  const idempotencyKey = options.idempotencyKey ?? uuid(2);
  const signature = await signLeadRequest(options.secret ?? SECRET, { body, timestamp, nonce, idempotencyKey });
  return new Request(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-HR-Integration-Version": "1",
      "X-HR-Key-Id": KEY_ID,
      "X-HR-Timestamp": timestamp,
      "X-HR-Nonce": nonce,
      "Idempotency-Key": idempotencyKey,
      "X-HR-Signature": signature
    },
    body
  });
}

test("normaliza telefone E.164 e e-mail sem alterar a parte local", () => {
  assert.equal(normalizeBrazilianPhone("(44) 99999-9999"), "+5544999999999");
  assert.equal(normalizeBrazilianPhone("+55 44 3333-2222"), "+554433332222");
  assert.equal(normalizeBrazilianPhone("+1 212 555 0100"), null);
  assert.equal(normalizeBrazilianPhone("99999-9999"), null);
  assert.equal(normalizeBrazilianPhone("44 9999-9999 ramal 1"), null);
  assert.equal(normalizeEmail(" Pessoa.Teste+Casa@EXAMPLE.INVALID "), "Pessoa.Teste+Casa@example.invalid");
});

test("valida contrato fechado, consentimento, origem e imóvel", () => {
  assert.equal(parseLeadIntegrationInput(baseLead).ok, true);
  assert.deepEqual(parseLeadIntegrationInput({ ...baseLead, extra: true }), { ok: false, code: "unknown_field" });
  assert.equal(parseLeadIntegrationInput({ ...baseLead, privacy: { ...baseLead.privacy, consent: false } }).ok, false);
  assert.equal(parseLeadIntegrationInput({ ...baseLead, source: { ...baseLead.source, system: "origem-forjada" } }).ok, false);
  assert.equal(parseLeadIntegrationInput({ ...baseLead, interest: { ...baseLead.interest, property_id: null } }).ok, false);
});

test("aceita HMAC válido e rejeita assinatura inválida", async () => {
  const { handler, crm } = setup();
  const valid = await handler(await signedRequest(baseLead));
  assert.equal(valid.status, 201);
  assert.equal((await valid.json()).status, "created");
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });

  const invalid = await handler(await signedRequest({ ...baseLead, request_id: uuid(9) }, {
    nonce: uuid(10), idempotencyKey: uuid(11), secret: "different-fictitious-secret"
  }));
  assert.equal(invalid.status, 401);
  assert.equal((await invalid.json()).error.code, "authentication_failed");
});

test("rejeita requisição expirada e tentativa de replay do nonce", async () => {
  const { handler } = setup();
  const expired = await handler(await signedRequest(baseLead, { timestamp: NOW - 301_000 }));
  assert.equal(expired.status, 401);
  assert.equal((await expired.json()).error.code, "expired_request");

  const request = await signedRequest(baseLead, { nonce: uuid(20), idempotencyKey: uuid(21) });
  assert.equal((await handler(request.clone())).status, 201);
  const replay = await handler(request.clone());
  assert.equal(replay.status, 409);
  assert.equal((await replay.json()).error.code, "replay_detected");
});

test("idempotência impede lead e notificação duplicados", async () => {
  const { handler, crm } = setup();
  const key = uuid(30);
  const first = await handler(await signedRequest(baseLead, { nonce: uuid(31), idempotencyKey: key }));
  const second = await handler(await signedRequest(baseLead, { nonce: uuid(32), idempotencyKey: key }));
  assert.equal(first.status, 201);
  assert.equal((await second.json()).status, "replayed");
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
});

test("registra lead recorrente no histórico sem criar nova notificação", async () => {
  const { handler, crm } = setup();
  await handler(await signedRequest(baseLead, { nonce: uuid(40), idempotencyKey: uuid(41) }));
  const recurring = {
    ...baseLead,
    request_id: uuid(42),
    interest: { ...baseLead.interest, message: "Segundo interesse fictício." }
  };
  const response = await handler(await signedRequest(recurring, { nonce: uuid(43), idempotencyKey: uuid(44) }));
  assert.equal((await response.json()).status, "interest_recorded");
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 1, notifications: 1, idempotency: 2 });
});

test("não mescla identidades quando telefone e e-mail pertencem a leads distintos", async () => {
  const { handler, crm } = setup();
  const first = { ...baseLead, contact: { name: "Pessoa Fictícia A", phone: "+5544999999999", email: "a@example.invalid" } };
  const second = { ...baseLead, request_id: uuid(51), contact: { name: "Pessoa Fictícia B", phone: "+5544988888888", email: "b@example.invalid" } };
  await handler(await signedRequest(first, { nonce: uuid(52), idempotencyKey: uuid(53) }));
  await handler(await signedRequest(second, { nonce: uuid(54), idempotencyKey: uuid(55) }));
  const conflict = { ...baseLead, request_id: uuid(56), contact: { name: "Pessoa Fictícia C", phone: first.contact.phone, email: second.contact.email } };
  const response = await handler(await signedRequest(conflict, { nonce: uuid(57), idempotencyKey: uuid(58) }));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, "identity_conflict");
  assert.deepEqual(crm.snapshot(), { leads: 2, history: 0, notifications: 2, idempotency: 2 });
});

test("aplica rate limiting sem nova escrita ou notificação", async () => {
  const { handler, crm } = setup(1);
  await handler(await signedRequest(baseLead, { nonce: uuid(60), idempotencyKey: uuid(61) }));
  const limited = await handler(await signedRequest({ ...baseLead, request_id: uuid(62) }, { nonce: uuid(63), idempotencyKey: uuid(64) }));
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
});

test("cliente assina, retenta falha temporária e preserva a idempotency key", async () => {
  const { handler, crm } = setup();
  const logger = new MemorySafeLogger();
  let calls = 0;
  const adapter = new HttpCrmLeadAdapter({
    endpoint: ENDPOINT,
    keyId: KEY_ID,
    secret: SECRET,
    logger,
    now: () => NOW,
    nonce: () => uuid(70 + ++calls),
    wait: async () => undefined,
    fetchImpl: async (input, init) => {
      if (calls === 1) return Response.json({ request_id: baseLead.request_id, error: { code: "dependency_unavailable", message: "Falha simulada.", retryable: true } }, { status: 503 });
      return handler(new Request(input, init));
    }
  });
  const result = await adapter.send(baseLead, uuid(79));
  assert.equal("status" in result && result.status, "created");
  assert.equal(logger.events.filter((event) => event.data.event === "crm_transport_retry").length, 1);
  assert.equal(crm.snapshot().notifications, 1);
});

test("falha de comunicação encerra após o limite de tentativas", async () => {
  const logger = new MemorySafeLogger();
  const adapter = new HttpCrmLeadAdapter({
    endpoint: ENDPOINT,
    keyId: KEY_ID,
    secret: SECRET,
    logger,
    maxAttempts: 2,
    wait: async () => undefined,
    fetchImpl: async () => { throw new Error("Falha simulada de rede"); }
  });
  await assert.rejects(() => adapter.send(baseLead, uuid(80)), /indisponível após retentativas/u);
});

test("feature flag permanece desativada por padrão", () => {
  assert.equal(isCrmIntegrationEnabled(undefined), false);
  assert.equal(isCrmIntegrationEnabled("false"), false);
  assert.equal(isCrmIntegrationEnabled("true"), true);
});

test("serviço do site não chama o transporte com feature flag desativada", async () => {
  let transportCalls = 0;
  const service = createSiteLeadService({
    enabled: () => false,
    transport: { send: async () => { transportCalls++; throw new Error("não deveria chamar"); } },
    properties: { findPublished: async () => { throw new Error("não deveria consultar"); } },
    now: () => NOW
  });
  const result = await service({
    submissionId: uuid(99),
    name: "Pessoa Fictícia",
    phone: "+5544999999999",
    propertyId: baseLead.interest.property_id!,
    channel: "property-contact",
    consent: true,
    consentTextVersion: "lead-v1",
    formStartedAt: NOW - 5_000
  });
  assert.equal("error" in result && result.error.code, "integration_disabled");
  assert.equal(transportCalls, 0);
});

test("serviço do site deriva referência e URL do imóvel publicado", async () => {
  const transported: LeadIntegrationInput[] = [];
  const service = createSiteLeadService({
    enabled: () => true,
    transport: {
      send: async (input) => {
        transported.push(input);
        return { request_id: input.request_id, status: "created", lead_id: "opaco", retryable: false };
      }
    },
    properties: {
      findPublished: async (id) => ({
        id,
        reference: "REFERENCIA-DO-SERVIDOR",
        url: "https://example.invalid/imoveis/derivado-no-servidor"
      })
    },
    now: () => NOW,
    uuid: (() => {
      let value = 100;
      return () => uuid(++value);
    })()
  });
  const result = await service({
    submissionId: uuid(102),
    name: "Pessoa Fictícia",
    phone: "(44) 99999-9999",
    propertyId: baseLead.interest.property_id!,
    channel: "property-contact",
    consent: true,
    consentTextVersion: "lead-v1",
    formStartedAt: NOW - 5_000
  });
  assert.equal("status" in result && result.status, "created");
  assert.equal(transported[0]?.interest.property_reference, "REFERENCIA-DO-SERVIDOR");
  assert.equal(transported[0]?.interest.property_url, "https://example.invalid/imoveis/derivado-no-servidor");
  assert.equal(transported[0]?.contact.phone, "+5544999999999");
});

test("logs estruturados não vazam telefone, e-mail ou segredo", async () => {
  const { handler, logger } = setup();
  await handler(await signedRequest(baseLead, { nonce: uuid(90), idempotencyKey: uuid(91) }));
  const serialized = JSON.stringify(logger.events);
  assert.doesNotMatch(serialized, /999999999|pessoa\.ficticia|fictitious-local-secret/iu);
  assert.match(serialized, /crm_lead_processed/u);
});
