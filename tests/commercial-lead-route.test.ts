import assert from "node:assert/strict";
import test from "node:test";
import { createCommercialLeadRoute } from "../src/lib/commercial-lead-route.ts";
import { HttpCrmLeadAdapter } from "../src/lib/crm-integration/client.ts";
import { createCrmLeadHandler } from "../src/lib/crm-integration/handler.ts";
import { MemorySafeLogger } from "../src/lib/crm-integration/logger.ts";
import { InMemoryCrmLeadRepository, InMemoryRateLimiter, InMemoryReplayProtection } from "../src/lib/crm-integration/memory.ts";
import { createSiteLeadService } from "../src/lib/crm-integration/site-service.ts";
import { CRM_FUNCTION_PATH, type LeadIntegrationInput } from "../src/lib/crm-integration/types.ts";
import { createNotificationDispatcher, InMemoryNotificationOutbox, NotificationAwareCrmLeadRepository, type LeadNotificationPayload } from "../src/lib/crm-integration/notification-flow.ts";

const NOW = Date.UTC(2026, 11, 11, 18, 0, 0);
const SECRET = "segredo-exclusivamente-ficticio-para-teste-local-com-256-bits";
const PROPERTY_ID = "10000000-0000-4000-8000-000000000001";
const SUBMISSION_ID = "20000000-0000-4000-8000-000000000002";

function payload(overrides: Record<string, unknown> = {}) {
  return {
    submission_id: SUBMISSION_ID,
    name: "Pessoa Comercial Fictícia",
    phone: "(44) 99999-1234",
    email: "comercial@example.invalid",
    message: "Gostaria de conhecer o imóvel fictício.",
    purpose: "property-interest",
    property_id: PROPERTY_ID,
    page_path: "/imoveis/ficticio?utm_source=portal&utm_medium=cpc",
    utm_source: "portal",
    utm_medium: "cpc",
    utm_campaign: "campanha-ficticia",
    utm_content: "card-a",
    utm_term: "apartamento-ficticio",
    consent: true,
    consent_text_version: "commercial-lead-v1",
    website: "",
    form_started_at: NOW - 5_000,
    ...overrides
  };
}

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/commercial-leads", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost", "Sec-Fetch-Site": "same-origin", ...headers },
    body: JSON.stringify(body)
  });
}

function fullFlow() {
  const crm = new InMemoryCrmLeadRepository("pepper-ficticio");
  const outbox = new InMemoryNotificationOutbox();
  const notificationLogger = new MemorySafeLogger();
  const notificationAwareCrm = new NotificationAwareCrmLeadRepository({ crm, outbox, logger: notificationLogger, now: () => NOW });
  const captured: LeadIntegrationInput[] = [];
  const edge = createCrmLeadHandler({
    keys: { getSecret: async (key) => key === "test-key" ? SECRET : null },
    replay: new InMemoryReplayProtection(), rateLimiter: new InMemoryRateLimiter(10), crm: notificationAwareCrm,
    logger: new MemorySafeLogger(), fingerprintPepper: "pepper-rate-ficticio", now: () => NOW
  });
  const transport = new HttpCrmLeadAdapter({
    endpoint: `http://localhost${CRM_FUNCTION_PATH}`, keyId: "test-key", secret: SECRET,
    logger: new MemorySafeLogger(), now: () => NOW, nonce: () => crypto.randomUUID(), wait: async () => undefined,
    fetchImpl: async (_url, init) => {
      captured.push(JSON.parse(String(init?.body)) as LeadIntegrationInput);
      return edge(new Request(`http://localhost${CRM_FUNCTION_PATH}`, init));
    }
  });
  const service = createSiteLeadService({
    enabled: () => true, transport, now: () => NOW,
    uuid: () => "30000000-0000-4000-8000-000000000003",
    properties: { findPublished: async (id) => id === PROPERTY_ID ? { id, reference: "FICTICIO-01", url: "https://example.invalid/imoveis/ficticio" } : null }
  });
  return { route: createCommercialLeadRoute({ submit: service, enabled: () => true }), crm, captured, outbox, notificationLogger };
}

test("fluxo completo chega à notificação simulada com os campos compatíveis", async () => {
  const { route, crm, captured, outbox, notificationLogger } = fullFlow();
  const response = await route(request(payload()));
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, "success");
  assert.equal(captured[0].interest.property_reference, "FICTICIO-01");
  assert.equal(captured[0].source.campaign, "campanha-ficticia");
  assert.match(captured[0].interest.message ?? "", /UTM source: portal/u);
  assert.match(captured[0].interest.message ?? "", /UTM term: apartamento-ficticio/u);
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
  const delivered: LeadNotificationPayload[] = [];
  const dispatch = createNotificationDispatcher({
    outbox, logger: notificationLogger, now: () => NOW,
    sender: { send: async (notification) => { delivered.push(notification); } }
  });
  assert.equal(await dispatch(), 1);
  assert.equal(delivered[0].name, "Pessoa Comercial Fictícia");
  assert.equal(delivered[0].phone, "+5544999991234");
  assert.equal(delivered[0].origin, "Heber Reis Imóveis");
  assert.equal(delivered[0].propertyReference, "FICTICIO-01");
  assert.equal(delivered[0].purpose, "Interesse em imóvel");
  assert.equal(outbox.snapshot()[0].state, "delivered");
});

test("lançamento em código (id sem UUID) chega ao CRM e à notificação identificado", async () => {
  const { route, crm, captured, outbox, notificationLogger } = fullFlow();
  const response = await route(request(payload({
    purpose: "launch",
    property_id: "lanc-be-dumont",
    page_path: "/imoveis/be-dumont",
  })));
  assert.equal(response.status, 201);
  // Mesmo canal dos imóveis prontos, com UUID estável e referência
  // identificada: é ela que entra no resumo do CRM e no alerta do Telegram.
  assert.equal(captured[0].source.channel, "property-contact");
  assert.match(captured[0].interest.property_id ?? "", /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
  assert.equal(captured[0].interest.property_reference, "BE Dumont (BE-DUMONT)");
  assert.equal(captured[0].interest.property_url, "https://imoveishop.com.br/imoveis/be-dumont");
  assert.match(captured[0].interest.message ?? "", /Empreendimento: BE Dumont/u);
  assert.match(captured[0].interest.message ?? "", /Referência: BE-DUMONT/u);
  assert.match(captured[0].interest.message ?? "", /Página: \/imoveis\/be-dumont/u);
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
  const delivered: LeadNotificationPayload[] = [];
  const dispatch = createNotificationDispatcher({
    outbox, logger: notificationLogger, now: () => NOW,
    sender: { send: async (notification) => { delivered.push(notification); } }
  });
  assert.equal(await dispatch(), 1);
  assert.equal(delivered[0].purpose, "Conhecer um lançamento");
  assert.equal(delivered[0].propertyReference, "BE Dumont (BE-DUMONT)");
});

test("rejeita id de lançamento desconhecido ou página divergente", async () => {
  const { route, crm } = fullFlow();
  const unknown = await route(request(payload({
    purpose: "launch", property_id: "lanc-inexistente", page_path: "/imoveis/be-dumont",
  })));
  assert.equal(unknown.status, 400);
  assert.equal((await unknown.json()).fields.property_id, "Imóvel de interesse inválido.");
  const mismatched = await route(request(payload({
    purpose: "launch", property_id: "lanc-be-dumont", page_path: "/imoveis/be-bonifacio",
  })));
  assert.equal(mismatched.status, 400);
  assert.deepEqual(crm.snapshot(), { leads: 0, history: 0, notifications: 0, idempotency: 0 });
});

test("reenvio concorrente usa a mesma chave e não duplica lead nem notificação", async () => {
  const { route, crm, outbox } = fullFlow();
  const [first, second] = await Promise.all([route(request(payload())), route(request(payload()))]);
  assert.deepEqual([first.status, second.status].sort(), [200, 201]);
  assert.deepEqual(crm.snapshot(), { leads: 1, history: 0, notifications: 1, idempotency: 1 });
  assert.equal(outbox.snapshot().length, 1);
});

test("valida campos, imóvel publicado, origem e antispam no servidor", async () => {
  const { route, crm } = fullFlow();
  const invalid = await route(request(payload({ phone: "123", consent: false })));
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys((await invalid.json()).fields).sort(), ["consent", "phone"]);
  const missingProperty = await route(request(payload({ property_id: "40000000-0000-4000-8000-000000000004" })));
  assert.equal(missingProperty.status, 400);
  const spam = await route(request(payload({ website: "spam" })));
  assert.equal(spam.status, 400);
  const crossOrigin = await route(request(payload(), { Origin: "https://malicioso.invalid", "Sec-Fetch-Site": "cross-site" }));
  assert.equal(crossOrigin.status, 403);
  assert.deepEqual(crm.snapshot(), { leads: 0, history: 0, notifications: 0, idempotency: 0 });
});

test("aceita páginas internas com UTM e rejeita URLs externas", async () => {
  const { route } = fullFlow();
  const longUtm = "campanha-" + "a".repeat(90);
  const accepted = await route(request(payload({
    page_path: `/imoveis/ficticio?utm_source=portal&utm_campaign=${longUtm}`,
    utm_campaign: longUtm,
  })));
  assert.equal(accepted.status, 201);

  const external = await route(request(payload({
    submission_id: "20000000-0000-4000-8000-000000000099",
    page_path: "https://externo.invalid/imoveis/ficticio",
  })));
  assert.equal(external.status, 400);
  assert.equal((await external.json()).fields.form, "Página de origem inválida.");
});

test("feature flag desligada e falha de dependência nunca retornam sucesso", async () => {
  let calls = 0;
  const disabled = createCommercialLeadRoute({ enabled: () => false, submit: async () => { calls++; throw new Error("não chamar"); } });
  const disabledResponse = await disabled(request(payload({ property_id: "id-local-nao-uuid" })));
  assert.equal(disabledResponse.status, 503);
  assert.equal((await disabledResponse.json()).status, "unavailable");
  assert.equal(calls, 0);

  const unavailable = createCommercialLeadRoute({ enabled: () => true, submit: async () => { throw new Error("falha simulada"); } });
  const unavailableResponse = await unavailable(request(payload()));
  assert.equal(unavailableResponse.status, 503);
  assert.equal((await unavailableResponse.json()).status, "unavailable");
});
