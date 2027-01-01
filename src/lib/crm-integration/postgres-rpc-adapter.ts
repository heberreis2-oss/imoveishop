import { contactFingerprint } from "./crypto.ts";
import { IdentityRepositoryError } from "./memory.ts";
import type {
  CrmLeadRepository,
  CrmWriteResult,
  LeadIntegrationInput,
  ReplayProtectionRepository,
  VerifiedRequestMetadata
} from "./types.ts";

export interface CrmIntegrationRpcClient {
  invoke<T>(functionName: "claim_nonce" | "receive_lead", parameters: Record<string, unknown>): Promise<T>;
}

type ReceiveLeadRpcResult = {
  request_id: string;
  status: "created" | "interest_recorded" | "replayed";
  lead_id: string;
  retryable: false;
};

export class PostgresRpcReplayProtection implements ReplayProtectionRepository {
  private readonly rpc: CrmIntegrationRpcClient;

  constructor(rpc: CrmIntegrationRpcClient) {
    this.rpc = rpc;
  }

  claimNonce(keyId: string, nonce: string, _now: number, expiresAt: number) {
    return this.rpc.invoke<boolean>("claim_nonce", {
      p_key_id: keyId,
      p_nonce: nonce,
      p_expires_at: new Date(expiresAt).toISOString()
    });
  }
}

export class PostgresRpcCrmLeadRepository implements CrmLeadRepository {
  private readonly rpc: CrmIntegrationRpcClient;
  private readonly fingerprintPepper: string;

  constructor(
    rpc: CrmIntegrationRpcClient,
    fingerprintPepper: string
  ) {
    this.rpc = rpc;
    this.fingerprintPepper = fingerprintPepper;
  }

  async processLead(input: LeadIntegrationInput, metadata: VerifiedRequestMetadata): Promise<CrmWriteResult> {
    const phoneFingerprint = input.contact.phone
      ? await contactFingerprint(this.fingerprintPepper, input.contact.phone)
      : null;
    const emailFingerprint = input.contact.email
      ? await contactFingerprint(this.fingerprintPepper, undefined, input.contact.email)
      : null;

    try {
      const result = await this.rpc.invoke<ReceiveLeadRpcResult>("receive_lead", {
        p_idempotency_key: metadata.idempotencyKey,
        p_request_id: input.request_id,
        p_payload_hash: metadata.payloadHash,
        p_nome: input.contact.name,
        p_telefone: input.contact.phone ?? null,
        p_email: input.contact.email ?? null,
        p_phone_fingerprint: phoneFingerprint,
        p_email_fingerprint: emailFingerprint,
        p_source_channel: input.source.channel,
        p_source_campaign: input.source.campaign,
        p_property_id: input.interest.property_id,
        p_property_reference: input.interest.property_reference,
        p_property_url: input.interest.property_url,
        p_message: input.interest.message,
        p_consent_text_version: input.privacy.consent_text_version,
        p_occurred_at: input.occurred_at
      });
      return {
        kind: result.status,
        leadId: result.lead_id,
        notificationScheduled: result.status === "created"
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("idempotency_conflict")) throw new IdentityRepositoryError("idempotency_conflict");
      if (message.includes("identity_conflict")) throw new IdentityRepositoryError("identity_conflict");
      throw error;
    }
  }
}
