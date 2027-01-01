import { signLeadRequest } from "./crypto.ts";
import { CRM_FUNCTION_PATH, CRM_INTEGRATION_VERSION, type LeadIntegrationInput, type LeadIntegrationResponse, type SafeLogger } from "./types.ts";

type ClientOptions = {
  endpoint: string;
  keyId: string;
  secret: string;
  fetchImpl?: typeof fetch;
  logger: SafeLogger;
  timeoutMs?: number;
  maxAttempts?: number;
  now?: () => number;
  nonce?: () => string;
  wait?: (milliseconds: number) => Promise<void>;
};

export interface CrmLeadTransport {
  send(input: LeadIntegrationInput, idempotencyKey: string): Promise<LeadIntegrationResponse>;
}

export class HttpCrmLeadAdapter implements CrmLeadTransport {
  private readonly options: ClientOptions;

  constructor(options: ClientOptions) {
    this.options = options;
    const url = new URL(options.endpoint);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      throw new Error("O endpoint CRM deve usar HTTPS fora do ambiente local.");
    }
    if (!url.pathname.endsWith(CRM_FUNCTION_PATH)) throw new Error("Caminho da função CRM inválido.");
  }

  async send(input: LeadIntegrationInput, idempotencyKey: string) {
    const body = JSON.stringify(input);
    const fetchImpl = this.options.fetchImpl ?? fetch;
    const attempts = this.options.maxAttempts ?? 3;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const timestamp = String(Math.floor((this.options.now?.() ?? Date.now()) / 1_000));
      const nonce = this.options.nonce?.() ?? crypto.randomUUID();
      const signature = await signLeadRequest(this.options.secret, { body, timestamp, nonce, idempotencyKey });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 10_000);
      try {
        const headers = {
          "Content-Type": "application/json; charset=utf-8",
          "X-HR-Integration-Version": CRM_INTEGRATION_VERSION,
          "X-HR-Key-Id": this.options.keyId,
          "X-HR-Timestamp": timestamp,
          "X-HR-Nonce": nonce,
          "Idempotency-Key": idempotencyKey,
          "X-HR-Signature": signature
        };
        const request = (url: string) => fetchImpl(url, {
          method: "POST",
          redirect: "manual",
          signal: controller.signal,
          headers,
          body
        });
        let response = await request(this.options.endpoint);
        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get("location");
          if (!location) throw new Error("crm_redirect_without_location");
          const source = new URL(this.options.endpoint);
          const target = new URL(location, source);
          const projectRef = source.hostname.split(".")[0];
          const allowedHost = target.hostname === source.hostname || target.hostname === `${projectRef}.functions.supabase.co`;
          if (target.protocol !== "https:" || target.pathname !== source.pathname || !allowedHost) throw new Error("crm_redirect_not_allowed");
          response = await request(target.toString());
        }
        if (response.status >= 300 && response.status < 400) throw new Error("crm_redirect_loop");
        const parsed = await response.json() as LeadIntegrationResponse;
        if (response.ok || ![429, 500, 502, 503, 504].includes(response.status) || attempt === attempts) return parsed;
      } catch (error) {
        if (attempt === attempts) throw new Error("CRM indisponível após retentativas.", { cause: error });
      } finally {
        clearTimeout(timeout);
      }
      this.options.logger.warn({ event: "crm_transport_retry", requestId: input.request_id, attempt, errorClass: "retryable_response" });
      await (this.options.wait?.(attempt === 1 ? 1_000 : attempt === 2 ? 4_000 : 16_000) ?? Promise.resolve());
    }
    throw new Error("CRM indisponível.");
  }
}

export function isCrmIntegrationEnabled(value = process.env.CRM_INTEGRATION_ENABLED) {
  return value === "true";
}
