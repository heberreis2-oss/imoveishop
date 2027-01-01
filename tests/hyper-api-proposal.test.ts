import assert from "node:assert/strict";
import test from "node:test";
import { createHyperApiHandler } from "../supabase/proposals/functions/hyper-api/handler.ts";

function request(record: Record<string, unknown> = { nome: "Pessoa Fictícia", telefone: "+5544999990000", origem: "Teste", canal: "site" }) {
  return new Request("https://example.invalid/hyper-api", {
    method: "POST",
    body: JSON.stringify({ record }),
  });
}

test("hyper-api usa secrets e confirma somente HTTP 2xx", async () => {
  let calledUrl = "";
  const handler = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : "chat-ficticio",
    fetch: async (url) => { calledUrl = String(url); return new Response("{}", { status: 200 }); },
    logError: () => assert.fail("não deveria registrar erro"),
  });
  const response = await handler(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true, delivered: true });
  assert.match(calledUrl, /token-ficticio/u);
});

test("hyper-api trata configuração ausente e falha HTTP sem expor payload", async () => {
  const events: Array<{ event: string; errorClass: string }> = [];
  const missing = createHyperApiHandler({ getEnv: () => undefined, fetch, logError: (event) => events.push(event) });
  assert.equal((await missing(request())).status, 502);
  const failed = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : "chat-ficticio",
    fetch: async () => new Response("erro sensível", { status: 500 }),
    logError: (event) => events.push(event),
  });
  assert.equal((await failed(request())).status, 502);
  assert.deepEqual(events.map((event) => event.errorClass), ["telegram_configuration_missing", "telegram_http_500"]);
  assert.doesNotMatch(JSON.stringify(events), /Pessoa Fictícia|\+5544|token-ficticio|erro sensível/u);
});

test("hyper-api diferencia Heber Reis usando os campos persistidos no CRM", async () => {
  let telegramText = "";
  const handler = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : "chat-ficticio",
    fetch: async (_url, init) => {
      telegramText = JSON.parse(String(init?.body)).text;
      return new Response("{}", { status: 200 });
    },
    logError: () => assert.fail("não deveria registrar erro"),
  });
  const response = await handler(request({
    nome: "Cliente Fictício",
    telefone: "+5544999990000",
    email: "cliente@example.invalid",
    origem: "heber-reis-imoveis",
    resumo: "Finalidade: Agendar uma visita\nImóvel de interesse: REF-FICTICIA-01",
    observacoes: "Gostaria de visitar no sábado.",
  }));
  assert.equal(response.status, 200);
  assert.equal(telegramText, [
    "🚨 NOVO LEAD — HEBER REIS IMÓVEIS",
    "",
    "👤 Nome: Cliente Fictício",
    "📞 Telefone: +5544999990000",
    "✉️ E-mail: cliente@example.invalid",
    "🏠 Imóvel de interesse: REF-FICTICIA-01",
    "🎯 Finalidade do contato: Agendar uma visita",
    "📝 Mensagem: Gostaria de visitar no sábado.",
    "🌐 Origem: heber-reis-imoveis",
  ].join("\n"));
});

test("hyper-api omite campos opcionais vazios para Heber Reis", async () => {
  let telegramText = "";
  const handler = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : "chat-ficticio",
    fetch: async (_url, init) => {
      telegramText = JSON.parse(String(init?.body)).text;
      return new Response("{}", { status: 200 });
    },
    logError: () => assert.fail("não deveria registrar erro"),
  });
  await handler(request({
    nome: "Cliente Fictício",
    telefone: "+5544999990000",
    origem: "heber-reis-imoveis",
    resumo: "Finalidade: Outros assuntos",
    observacoes: "   ",
  }));
  assert.match(telegramText, /Finalidade do contato: Outros assuntos/u);
  assert.doesNotMatch(telegramText, /E-mail|Imóvel de interesse|Mensagem:/u);
});

test("hyper-api identifica interesse recorrente sem alterar o formato de novo lead", async () => {
  let telegramText = "";
  const handler = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : "chat-ficticio",
    fetch: async (_url, init) => {
      telegramText = JSON.parse(String(init?.body)).text;
      return new Response("{}", { status: 200 });
    },
    logError: () => assert.fail("não deveria registrar erro"),
  });
  await handler(request({
    nome: "Cliente Recorrente Fictício",
    telefone: "+5544999990000",
    origem: "heber-reis-imoveis",
    notification_kind: "new_interest",
    resumo: "Finalidade: Agendar uma visita\nImóvel de interesse: REF-FICTICIA-02",
    observacoes: "Quero conhecer este novo imóvel.",
  }));
  assert.match(telegramText, /^🚨 NOVO INTERESSE — HEBER REIS IMÓVEIS/u);
  assert.match(telegramText, /REF-FICTICIA-02/u);
  assert.match(telegramText, /Agendar uma visita/u);
  assert.match(telegramText, /Quero conhecer este novo imóvel/u);
});

test("hyper-api preserva integralmente o formato original para outras origens", async () => {
  let telegramText = "";
  const handler = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : "chat-ficticio",
    fetch: async (_url, init) => {
      telegramText = JSON.parse(String(init?.body)).text;
      return new Response("{}", { status: 200 });
    },
    logError: () => assert.fail("não deveria registrar erro"),
  });
  await handler(request({
    nome: "Pessoa Fictícia",
    telefone: "+5544999990000",
    origem: "GPTMaker",
    canal: "WhatsApp",
    resumo: "Resumo fictício",
  }));
  assert.equal(telegramText, `
🚨 Novo Lead Vellance

👤 Nome: Pessoa Fictícia
📞 Telefone: +5544999990000
🌐 Origem: GPTMaker
📡 Canal: WhatsApp

📝 Resumo:
Resumo fictício
`);
});

test("hyper-api exige HMAC valido quando a protecao esta ativada", async () => {
  const secret = "segredo-ficticio-de-teste";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = "00000000-0000-4000-8000-000000000001";
  const body = JSON.stringify({ record: { nome: "Teste Ficticio", telefone: "+554400000000", origem: "heber-reis-imoveis" } });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${nonce}.${body}`)));
  const signature = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  let telegramCalls = 0;
  let nonceClaims = 0;
  const handler = createHyperApiHandler({
    getEnv: (name) => name === "TELEGRAM_BOT_TOKEN" ? "token-ficticio" : name === "TELEGRAM_CHAT_ID" ? "chat-ficticio" : name === "HYPER_API_WEBHOOK_SECRET" ? secret : name === "SUPABASE_URL" ? "https://crm.invalid" : name === "SUPABASE_ANON_KEY" ? "anon-ficticia" : "true",
    fetch: async (url) => {
      if (String(url).includes("claim_heber_reis_webhook_nonce")) {
        nonceClaims += 1;
        return Response.json(nonceClaims === 1);
      }
      telegramCalls += 1;
      return new Response("{}", { status: 200 });
    },
    logError: () => undefined,
  });
  const valid = await handler(new Request("https://example.invalid/hyper-api", {
    method: "POST",
    headers: { "x-heber-timestamp": timestamp, "x-heber-nonce": nonce, "x-heber-signature": `v1=${signature}` },
    body,
  }));
  const replay = await handler(new Request("https://example.invalid/hyper-api", {
    method: "POST",
    headers: { "x-heber-timestamp": timestamp, "x-heber-nonce": nonce, "x-heber-signature": `v1=${signature}` },
    body,
  }));
  const invalid = await handler(new Request("https://example.invalid/hyper-api", { method: "POST", body }));
  assert.equal(valid.status, 200);
  assert.equal(replay.status, 409);
  assert.equal(invalid.status, 401);
  assert.equal(telegramCalls, 1);
});
