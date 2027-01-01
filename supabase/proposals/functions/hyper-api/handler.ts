const TELEGRAM_TIMEOUT_MS = 5_000;

type Dependencies = {
  getEnv(name: "TELEGRAM_BOT_TOKEN" | "TELEGRAM_CHAT_ID" | "HYPER_API_WEBHOOK_SECRET" | "HYPER_API_REQUIRE_HMAC" | "SUPABASE_URL" | "SUPABASE_ANON_KEY"): string | undefined;
  fetch: typeof fetch;
  logError(event: { event: string; errorClass: string }): void;
};

const HMAC_MAX_AGE_SECONDS = 300;

function summaryValue(summary: unknown, label: string) {
  if (typeof summary !== "string") return null;
  const prefix = `${label}:`;
  const line = summary.split(/\r?\n/u).find((item) => item.trim().startsWith(prefix));
  return line ? line.trim().slice(prefix.length).trim() || null : null;
}

async function validHmac(request: Request, body: string, secret: string) {
  const timestamp = request.headers.get("x-heber-timestamp");
  const nonce = request.headers.get("x-heber-nonce");
  const signature = request.headers.get("x-heber-signature");
  if (!timestamp || !nonce || !/^[0-9a-f-]{36}$/u.test(nonce) || !signature?.startsWith("v1=")) return false;
  const issuedAt = Number(timestamp);
  if (!Number.isInteger(issuedAt) || Math.abs(Math.floor(Date.now() / 1000) - issuedAt) > HMAC_MAX_AGE_SECONDS) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const supplied = signature.slice(3);
  if (!/^[0-9a-f]{64}$/u.test(supplied)) return false;
  return crypto.subtle.verify("HMAC", key, Uint8Array.from(supplied.match(/.{2}/gu) ?? [], (pair) => Number.parseInt(pair, 16)), new TextEncoder().encode(`${timestamp}.${nonce}.${body}`));
}

async function claimNonce(request: Request, body: string, dependencies: Dependencies) {
  const supabaseUrl = dependencies.getEnv("SUPABASE_URL");
  const anonKey = dependencies.getEnv("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) throw new Error("replay_configuration_missing");
  const response = await dependencies.fetch(`${supabaseUrl}/rest/v1/rpc/claim_heber_reis_webhook_nonce`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify({
      p_nonce: request.headers.get("x-heber-nonce"),
      p_timestamp: request.headers.get("x-heber-timestamp"),
      p_payload: body,
      p_signature: request.headers.get("x-heber-signature"),
    }),
  });
  if (!response.ok) throw new Error(`replay_http_${response.status}`);
  return await response.json() === true;
}

export function createHyperApiHandler(dependencies: Dependencies) {
  return async function handler(request: Request) {
    try {
      const telegramToken = dependencies.getEnv("TELEGRAM_BOT_TOKEN");
      const telegramChatId = dependencies.getEnv("TELEGRAM_CHAT_ID");
      if (!telegramToken || !telegramChatId) throw new Error("telegram_configuration_missing");

      const rawBody = await request.text();
      const requireHmac = dependencies.getEnv("HYPER_API_REQUIRE_HMAC") === "true";
      const hasHmac = request.headers.has("x-heber-signature") || request.headers.has("x-heber-timestamp") || request.headers.has("x-heber-nonce");
      if (requireHmac || hasHmac) {
        const webhookSecret = dependencies.getEnv("HYPER_API_WEBHOOK_SECRET");
        if (!webhookSecret) throw new Error("webhook_configuration_missing");
        if (!await validHmac(request, rawBody, webhookSecret)) {
          dependencies.logError({ event: "telegram_delivery_failed", errorClass: "webhook_authentication_failed" });
          return Response.json({ success: false, delivered: false }, { status: 401 });
        }
        if (!await claimNonce(request, rawBody, dependencies)) {
          dependencies.logError({ event: "telegram_delivery_failed", errorClass: "webhook_replay_detected" });
          return Response.json({ success: false, delivered: false }, { status: 409 });
        }
      }
      const body = JSON.parse(rawBody) as Record<string, unknown>;
      const lead = body.record && typeof body.record === "object"
        ? body.record as Record<string, unknown>
        : body;
      const nome = typeof lead.nome === "string" && lead.nome ? lead.nome : "Sem nome";
      const telefone = typeof lead.telefone === "string" && lead.telefone ? lead.telefone : "Não informado";
      const origem = typeof lead.origem === "string" && lead.origem ? lead.origem : "GPTMaker";
      const canal = typeof lead.canal === "string" && lead.canal ? lead.canal : "WhatsApp";
      const resumo = typeof lead.resumo === "string" && lead.resumo ? lead.resumo : "Sem resumo";
      const isHeberReisLead = origem === "heber-reis-imoveis";
      const email = typeof lead.email === "string" && lead.email.trim() ? lead.email.trim() : null;
      const property = [lead.imovel, lead.imovel_interesse, lead.property_reference]
        .find((value) => typeof value === "string" && value.trim()) ?? summaryValue(lead.resumo, "Imóvel de interesse");
      const purpose = [lead.finalidade, lead.finalidade_contato, lead.source_channel]
        .find((value) => typeof value === "string" && value.trim()) ?? summaryValue(lead.resumo, "Finalidade");
      const customerMessage = typeof lead.observacoes === "string" && lead.observacoes.trim()
        ? lead.observacoes.trim()
        : null;
      const isNewInterest = lead.notification_kind === "new_interest";
      const mensagem = isHeberReisLead
        ? [
            isNewInterest ? "🚨 NOVO INTERESSE — HEBER REIS IMÓVEIS" : "🚨 NOVO LEAD — HEBER REIS IMÓVEIS",
            "",
            `👤 Nome: ${nome}`,
            `📞 Telefone: ${telefone}`,
            ...(email ? [`✉️ E-mail: ${email}`] : []),
            ...(typeof property === "string" ? [`🏠 Imóvel de interesse: ${property.trim()}`] : []),
            ...(typeof purpose === "string" ? [`🎯 Finalidade do contato: ${purpose.trim()}`] : []),
            ...(customerMessage ? [`📝 Mensagem: ${customerMessage}`] : []),
            `🌐 Origem: ${origem}`,
          ].join("\n")
        : `
🚨 Novo Lead Vellance

👤 Nome: ${nome}
📞 Telefone: ${telefone}
🌐 Origem: ${origem}
📡 Canal: ${canal}

📝 Resumo:
${resumo}
`;

      const response = await dependencies.fetch(
        `https://api.telegram.org/bot${telegramToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: telegramChatId, text: mensagem }),
          signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
        },
      );
      if (!response.ok) throw new Error(`telegram_http_${response.status}`);
      return Response.json({ success: true, delivered: true });
    } catch (error) {
      const errorClass = error instanceof Error ? error.message : "unknown_error";
      dependencies.logError({ event: "telegram_delivery_failed", errorClass });
      return Response.json({ success: false, delivered: false }, { status: 502 });
    }
  };
}
