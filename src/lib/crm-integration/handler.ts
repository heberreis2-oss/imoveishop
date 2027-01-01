import { contactFingerprint, sha256Hex, verifyLeadSignature } from "./crypto.ts";
import { IdentityRepositoryError } from "./memory.ts";
import {
  CRM_INTEGRATION_VERSION,
  CRM_MAX_BODY_BYTES,
  type CrmLeadRepository,
  type HmacKeyProvider,
  type LeadIntegrationErrorCode,
  type LeadRateLimiter,
  type ReplayProtectionRepository,
  type SafeLogger
} from "./types.ts";
import { isUuidV4, parseLeadIntegrationInput } from "./validation.ts";

type Dependencies = {
  keys: HmacKeyProvider;
  replay: ReplayProtectionRepository;
  rateLimiter: LeadRateLimiter;
  crm: CrmLeadRepository;
  logger: SafeLogger;
  fingerprintPepper: string;
  now?: () => number;
};

const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff"
};

function errorResponse(status: number, code: LeadIntegrationErrorCode, requestId: string | null, retryable = false, retryAfter?: number) {
  return Response.json({
    request_id: requestId,
    error: { code, message: "Não foi possível aceitar os dados enviados.", retryable }
  }, {
    status,
    headers: { ...RESPONSE_HEADERS, ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}) }
  });
}

export function createCrmLeadHandler(dependencies: Dependencies) {
  return async function handle(request: Request) {
    const startedAt = dependencies.now?.() ?? Date.now();
    let requestId: string | null = null;
    let keyId: string | undefined;
    try {
      if (request.method !== "POST" || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
        return errorResponse(400, "invalid_request", null);
      }
      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > CRM_MAX_BODY_BYTES) return errorResponse(413, "payload_too_large", null);
      const body = await request.text();
      if (new TextEncoder().encode(body).byteLength > CRM_MAX_BODY_BYTES) return errorResponse(413, "payload_too_large", null);

      const version = request.headers.get("x-hr-integration-version");
      keyId = request.headers.get("x-hr-key-id") ?? undefined;
      const timestamp = request.headers.get("x-hr-timestamp");
      const nonce = request.headers.get("x-hr-nonce");
      const idempotencyKey = request.headers.get("idempotency-key");
      const signature = request.headers.get("x-hr-signature");
      if (version !== CRM_INTEGRATION_VERSION || !keyId || !timestamp || !nonce || !idempotencyKey || !signature ||
          !/^\d{10}$/u.test(timestamp) || !isUuidV4(nonce) || !isUuidV4(idempotencyKey)) {
        return errorResponse(400, "invalid_request", null);
      }

      const now = dependencies.now?.() ?? Date.now();
      const timestampMs = Number(timestamp) * 1_000;
      if (Math.abs(now - timestampMs) > 300_000) return errorResponse(401, "expired_request", null);
      const secret = await dependencies.keys.getSecret(keyId);
      if (!secret || !(await verifyLeadSignature(secret, { signature, body, timestamp, nonce, idempotencyKey }))) {
        dependencies.logger.warn({ event: "crm_auth_rejected", keyId, errorClass: "authentication_failed" });
        return errorResponse(401, "authentication_failed", null);
      }
      if (!(await dependencies.replay.claimNonce(keyId, nonce, now, now + 600_000))) {
        return errorResponse(409, "replay_detected", null);
      }

      let raw: unknown;
      try { raw = JSON.parse(body); } catch { return errorResponse(400, "invalid_request", null); }
      const parsed = parseLeadIntegrationInput(raw);
      if (!parsed.ok) return errorResponse(400, parsed.code, null);
      requestId = parsed.value.request_id;
      if (Math.abs(now - new Date(parsed.value.occurred_at).valueOf()) > 300_000) {
        return errorResponse(422, "validation_failed", requestId);
      }

      const fingerprint = await contactFingerprint(dependencies.fingerprintPepper, parsed.value.contact.phone, parsed.value.contact.email);
      const limit = await dependencies.rateLimiter.consume({ keyId, contactFingerprint: fingerprint, now });
      if (!limit.allowed) return errorResponse(429, "rate_limited", requestId, true, limit.retryAfterSeconds);

      const payloadHash = await sha256Hex(body);
      const result = await dependencies.crm.processLead(parsed.value, { keyId, nonce, idempotencyKey, payloadHash, receivedAt: now });
      dependencies.logger.info({ event: "crm_lead_processed", requestId, keyId, status: result.kind, durationMs: now - startedAt });
      return Response.json({ request_id: requestId, status: result.kind, lead_id: result.leadId, retryable: false }, {
        status: result.kind === "created" ? 201 : 200,
        headers: RESPONSE_HEADERS
      });
    } catch (error) {
      if (error instanceof IdentityRepositoryError) {
        return errorResponse(409, error.code, requestId);
      }
      dependencies.logger.error({ event: "crm_lead_failed", ...(requestId ? { requestId } : {}), ...(keyId ? { keyId } : {}), errorClass: "internal_error" });
      return errorResponse(500, "internal_error", requestId, true);
    }
  };
}
