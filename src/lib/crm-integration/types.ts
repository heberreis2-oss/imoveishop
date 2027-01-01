export const CRM_INTEGRATION_VERSION = "1" as const;
export const CRM_FUNCTION_PATH = "/functions/v1/heber_reis_receive_lead" as const;
export const CRM_MAX_BODY_BYTES = 16 * 1024;

export type LeadSourceChannel = "property-contact" | "general-contact" | "whatsapp-intent";

export type LeadIntegrationInput = {
  request_id: string;
  occurred_at: string;
  source: {
    system: "heber-reis-imoveis";
    channel: LeadSourceChannel;
    campaign: string | null;
  };
  contact: {
    name: string;
    phone?: string;
    email?: string;
  };
  interest: {
    property_id: string | null;
    property_reference: string | null;
    property_url: string | null;
    message: string | null;
  };
  privacy: {
    consent: true;
    consent_text_version: string;
  };
};

export type LeadSuccessStatus = "created" | "interest_recorded" | "replayed";

export type LeadIntegrationSuccess = {
  request_id: string;
  status: LeadSuccessStatus;
  lead_id: string;
  retryable: false;
};

export type LeadIntegrationErrorCode =
  | "invalid_request"
  | "unknown_field"
  | "validation_failed"
  | "authentication_failed"
  | "forbidden"
  | "expired_request"
  | "replay_detected"
  | "idempotency_conflict"
  | "identity_conflict"
  | "payload_too_large"
  | "rate_limited"
  | "dependency_unavailable"
  | "internal_error"
  | "integration_disabled";

export type LeadIntegrationError = {
  request_id: string | null;
  error: {
    code: LeadIntegrationErrorCode;
    message: string;
    retryable: boolean;
  };
};

export type LeadIntegrationResponse = LeadIntegrationSuccess | LeadIntegrationError;

export type VerifiedRequestMetadata = {
  keyId: string;
  nonce: string;
  idempotencyKey: string;
  payloadHash: string;
  receivedAt: number;
};

export type CrmWriteResult = {
  kind: "created" | "interest_recorded" | "replayed";
  leadId: string;
  notificationScheduled: boolean;
};

export type SafeLogEvent = {
  event: string;
  requestId?: string;
  keyId?: string;
  status?: string;
  attempt?: number;
  durationMs?: number;
  errorClass?: string;
};

export interface SafeLogger {
  info(event: SafeLogEvent): void;
  warn(event: SafeLogEvent): void;
  error(event: SafeLogEvent): void;
}

export interface CrmLeadRepository {
  processLead(input: LeadIntegrationInput, metadata: VerifiedRequestMetadata): Promise<CrmWriteResult>;
}

export interface ReplayProtectionRepository {
  claimNonce(keyId: string, nonce: string, now: number, expiresAt: number): Promise<boolean>;
}

export interface LeadRateLimiter {
  consume(input: {
    keyId: string;
    contactFingerprint: string;
    now: number;
  }): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }>;
}

export interface HmacKeyProvider {
  getSecret(keyId: string): Promise<string | null>;
}
