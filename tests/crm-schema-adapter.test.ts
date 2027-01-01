import assert from "node:assert/strict";
import test from "node:test";
import {
  mapCanonicalInterestToProposal,
  mapCanonicalLeadToCrm,
  mapRecurringInterestToHistory
} from "../src/lib/crm-integration/crm-schema-adapter.ts";
import type { LeadIntegrationInput } from "../src/lib/crm-integration/types.ts";

const input: LeadIntegrationInput = {
  request_id: "10000000-0000-4000-8000-000000000001",
  occurred_at: "2026-12-11T15:00:00.000Z",
  source: { system: "heber-reis-imoveis", channel: "property-contact", campaign: "campanha-ficticia" },
  contact: { name: "Pessoa Fictícia", phone: "+5544999999999", email: "pessoa@example.invalid" },
  interest: {
    property_id: "20000000-0000-4000-8000-000000000002",
    property_reference: "IMOVEL-FICTICIO",
    property_url: "https://example.invalid/imoveis/ficticio",
    message: "Interesse exclusivamente fictício.\n[Contexto comercial]\nFinalidade: Agendar uma visita\nPágina: /imoveis/ficticio"
  },
  privacy: { consent: true, consent_text_version: "lead-v1" }
};

test("mapeia finalidade, imóvel e mensagem para os campos do CRM", () => {
  assert.deepEqual(mapCanonicalLeadToCrm(input), {
    nome: "Pessoa Fictícia",
    telefone: "+5544999999999",
    email: "pessoa@example.invalid",
    origem: "heber-reis-imoveis",
    canal: "site",
    status: "novo",
    corretor_id: null,
    resumo: "Finalidade: Agendar uma visita\nImóvel de interesse: IMOVEL-FICTICIO",
    observacoes: "Interesse exclusivamente fictício.",
    assumed_at: null
  });
});

test("mapeia recorrência para colunas reais do histórico sem alterar status", () => {
  assert.deepEqual(mapRecurringInterestToHistory("30000000-0000-4000-8000-000000000003", input), {
    lead_id: "30000000-0000-4000-8000-000000000003",
    user_id: null,
    action: "heber_reis_interest_received",
    description: "Novo interesse recebido pelo site Heber Reis: IMOVEL-FICTICIO",
    old_status: null,
    new_status: null
  });
});

test("preserva metadados estruturados na proposta isolada de interesses", () => {
  assert.deepEqual(mapCanonicalInterestToProposal("30000000-0000-4000-8000-000000000003", input), {
    request_id: input.request_id,
    lead_id: "30000000-0000-4000-8000-000000000003",
    source_system: "heber-reis-imoveis",
    source_channel: "property-contact",
    source_campaign: "campanha-ficticia",
    property_id: input.interest.property_id,
    property_reference: "IMOVEL-FICTICIO",
    property_url: input.interest.property_url,
    message: input.interest.message,
    consent_text_version: "lead-v1",
    occurred_at: input.occurred_at
  });
});
