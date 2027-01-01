import assert from "node:assert/strict";
import test from "node:test";
import { PostgresRpcCrmLeadRepository, PostgresRpcReplayProtection, type CrmIntegrationRpcClient } from "../src/lib/crm-integration/postgres-rpc-adapter.ts";
import type { LeadIntegrationInput } from "../src/lib/crm-integration/types.ts";

const input: LeadIntegrationInput = {
  request_id: "10000000-0000-4000-8000-000000000001",
  occurred_at: "2026-12-11T15:00:00.000Z",
  source: { system: "heber-reis-imoveis", channel: "property-contact", campaign: null },
  contact: { name: "Pessoa Fictícia", phone: "+5544999999999", email: "pessoa@example.invalid" },
  interest: {
    property_id: "20000000-0000-4000-8000-000000000002",
    property_reference: "FICTICIO-01",
    property_url: "https://example.invalid/imoveis/ficticio-01",
    message: "Interesse sintético."
  },
  privacy: { consent: true, consent_text_version: "lead-v1" }
};

test("adaptadores persistentes chamam apenas as funções transacionais previstas", async () => {
  const calls: Array<{ name: string; parameters: Record<string, unknown> }> = [];
  const rpc: CrmIntegrationRpcClient = {
    async invoke<T>(name: "claim_nonce" | "receive_lead", parameters: Record<string, unknown>): Promise<T> {
      calls.push({ name, parameters });
      return (name === "claim_nonce"
        ? true
        : { request_id: input.request_id, status: "created", lead_id: "30000000-0000-4000-8000-000000000003", retryable: false }) as T;
    }
  };

  const replay = new PostgresRpcReplayProtection(rpc);
  assert.equal(await replay.claimNonce("key-v1", "40000000-0000-4000-8000-000000000004", 0, Date.UTC(2026, 11, 11, 16)), true);
  const repository = new PostgresRpcCrmLeadRepository(rpc, "pepper-fictício-local");
  const result = await repository.processLead(input, {
    keyId: "key-v1",
    nonce: "40000000-0000-4000-8000-000000000004",
    idempotencyKey: "50000000-0000-4000-8000-000000000005",
    payloadHash: "a".repeat(64),
    receivedAt: Date.UTC(2026, 11, 11, 15)
  });

  assert.deepEqual(result, { kind: "created", leadId: "30000000-0000-4000-8000-000000000003", notificationScheduled: true });
  assert.deepEqual(calls.map((call) => call.name), ["claim_nonce", "receive_lead"]);
  assert.equal(calls[1].parameters.p_phone_fingerprint?.toString().length, 64);
  assert.equal(calls[1].parameters.p_email_fingerprint?.toString().length, 64);
  assert.equal(JSON.stringify(calls).includes(input.contact.phone!), true);
  assert.equal(JSON.stringify(calls).includes("pepper-fictício-local"), false);
});

test("adaptador converte conflitos conhecidos e propaga falhas de infraestrutura", async () => {
  const conflictRpc: CrmIntegrationRpcClient = { invoke: async () => { throw new Error("identity_conflict"); } };
  await assert.rejects(
    () => new PostgresRpcCrmLeadRepository(conflictRpc, "pepper-local").processLead(input, {
      keyId: "key", nonce: crypto.randomUUID(), idempotencyKey: crypto.randomUUID(), payloadHash: "b".repeat(64), receivedAt: 0
    }),
    { name: "IdentityRepositoryError", code: "identity_conflict" }
  );
  const unavailableRpc: CrmIntegrationRpcClient = { invoke: async () => { throw new Error("connection refused"); } };
  await assert.rejects(
    () => new PostgresRpcCrmLeadRepository(unavailableRpc, "pepper-local").processLead(input, {
      keyId: "key", nonce: crypto.randomUUID(), idempotencyKey: crypto.randomUUID(), payloadHash: "b".repeat(64), receivedAt: 0
    }),
    /connection refused/u
  );
});
