import { createCrmLeadHandler } from "../../../src/lib/crm-integration/handler.ts";
import { InMemoryRateLimiter } from "../../../src/lib/crm-integration/memory.ts";
import { consoleSafeLogger } from "../../../src/lib/crm-integration/logger.ts";
import { PostgresRpcCrmLeadRepository, PostgresRpcReplayProtection, type CrmIntegrationRpcClient } from "../../../src/lib/crm-integration/postgres-rpc-adapter.ts";
import postgres from "postgres";
import type {
  CrmLeadRepository,
  HmacKeyProvider,
  LeadRateLimiter,
  ReplayProtectionRepository,
  SafeLogger
} from "../../../src/lib/crm-integration/types.ts";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

export type HeberReisReceiveLeadDependencies = {
  keys: HmacKeyProvider;
  replay: ReplayProtectionRepository;
  rateLimiter: LeadRateLimiter;
  crm: CrmLeadRepository;
  logger: SafeLogger;
  fingerprintPepper: string;
  now?: () => number;
};

// Estrutura local e independente. O binding ao runtime Supabase será adicionado
// somente após confirmação do esquema e autorização expressa de implementação remota.
export function createHeberReisReceiveLeadFunction(dependencies: HeberReisReceiveLeadDependencies) {
  return createCrmLeadHandler(dependencies);
}

type PostgresClient = {
  unsafe<T extends Record<string, unknown>[]>(query: string, parameters?: unknown[]): Promise<T>;
};

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`missing_${name.toLowerCase()}`);
  return value;
}

function createKeyProvider() {
  const keyId = requiredEnv("CRM_INTEGRATION_KEY_ID");
  const secret = requiredEnv("CRM_INTEGRATION_HMAC_SECRET");
  if (secret.length < 32) throw new Error("invalid_crm_integration_hmac_secret");
  return { getSecret: async (requestedKeyId: string) => requestedKeyId === keyId ? secret : null };
}

function createRpcClient(sql: PostgresClient): CrmIntegrationRpcClient {
  return {
    async invoke<T>(functionName: "claim_nonce" | "receive_lead", parameters: Record<string, unknown>) {
      if (functionName === "claim_nonce") {
        const rows = await sql.unsafe<Array<{ result: T }>>(
          "select heber_reis_integration.claim_nonce($1::text, $2::uuid, $3::timestamptz) as result",
          [parameters.p_key_id, parameters.p_nonce, parameters.p_expires_at],
        );
        return rows[0]!.result;
      }
      const rows = await sql.unsafe<Array<{ result: T }>>(
        `select heber_reis_integration.receive_lead(
          $1::uuid, $2::uuid, $3::text, $4::text, $5::text, $6::text,
          $7::text, $8::text, $9::text, $10::text, $11::uuid, $12::text,
          $13::text, $14::text, $15::text, $16::timestamptz
        ) as result`,
        [
          parameters.p_idempotency_key, parameters.p_request_id, parameters.p_payload_hash,
          parameters.p_nome, parameters.p_telefone, parameters.p_email,
          parameters.p_phone_fingerprint, parameters.p_email_fingerprint,
          parameters.p_source_channel, parameters.p_source_campaign, parameters.p_property_id,
          parameters.p_property_reference, parameters.p_property_url, parameters.p_message,
          parameters.p_consent_text_version, parameters.p_occurred_at,
        ],
      );
      return rows[0]!.result;
    },
  };
}

export async function startHeberReisReceiveLeadRuntime() {
  const databaseUrl = requiredEnv("CRM_WRITER_DATABASE_URL");
  const parsedUrl = new URL(databaseUrl);
  if (parsedUrl.username !== "heber_reis_edge_writer.lwqjdxvzxollwkcqmbjc") {
    throw new Error("invalid_crm_writer_database_role");
  }

  const sql = postgres(databaseUrl, { prepare: false, max: 1 }) as unknown as PostgresClient;
  const rpc = createRpcClient(sql);
  const fingerprintPepper = requiredEnv("CRM_FINGERPRINT_PEPPER");
  if (fingerprintPepper.length < 32) throw new Error("invalid_crm_fingerprint_pepper");

  Deno.serve(createHeberReisReceiveLeadFunction({
    keys: createKeyProvider(),
    replay: new PostgresRpcReplayProtection(rpc),
    rateLimiter: new InMemoryRateLimiter(),
    crm: new PostgresRpcCrmLeadRepository(rpc, fingerprintPepper),
    logger: consoleSafeLogger,
    fingerprintPepper,
  }));
}

if (typeof Deno !== "undefined") {
  await startHeberReisReceiveLeadRuntime();
}
