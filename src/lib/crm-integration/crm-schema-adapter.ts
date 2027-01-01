import type { LeadIntegrationInput } from "./types.ts";

export const CRM_LEAD_STATUSES = [
  "novo",
  "contato_iniciado",
  "qualificado",
  "agendamento",
  "proposta",
  "fechado",
  "perdido"
] as const;

export type CrmLeadStatus = (typeof CRM_LEAD_STATUSES)[number];

export type CrmLeadInsert = {
  nome: string;
  telefone: string | null;
  email: string | null;
  origem: "heber-reis-imoveis";
  canal: "site";
  status: "novo";
  corretor_id: null;
  resumo: string;
  observacoes: string | null;
  assumed_at: null;
};

export type CrmLeadHistoryInsert = {
  lead_id: string;
  user_id: null;
  action: "heber_reis_interest_received";
  description: string | null;
  old_status: null;
  new_status: null;
};

export type ProposedCrmInterestInsert = {
  request_id: string;
  lead_id: string;
  source_system: "heber-reis-imoveis";
  source_channel: LeadIntegrationInput["source"]["channel"];
  source_campaign: string | null;
  property_id: string | null;
  property_reference: string | null;
  property_url: string | null;
  message: string | null;
  consent_text_version: string;
  occurred_at: string;
};

function contextValue(message: string | null, label: string) {
  if (!message) return null;
  const prefix = `${label}:`;
  const line = message.split(/\r?\n/u).find((item) => item.trim().startsWith(prefix));
  return line ? line.trim().slice(prefix.length).trim() || null : null;
}

function customerMessage(message: string | null) {
  if (!message) return null;
  const marker = "\n[Contexto comercial]\n";
  const content = message.includes(marker) ? message.split(marker, 1)[0] : message;
  return content.trim() || null;
}

export function mapCanonicalLeadToCrm(input: LeadIntegrationInput): CrmLeadInsert {
  const purpose = contextValue(input.interest.message, "Finalidade");
  const summary = [
    purpose ? `Finalidade: ${purpose}` : null,
    input.interest.property_reference ? `Imóvel de interesse: ${input.interest.property_reference}` : null
  ].filter(Boolean).join("\n");
  return {
    nome: input.contact.name,
    telefone: input.contact.phone ?? null,
    email: input.contact.email ?? null,
    origem: "heber-reis-imoveis",
    canal: "site",
    status: "novo",
    corretor_id: null,
    resumo: summary,
    observacoes: customerMessage(input.interest.message),
    assumed_at: null
  };
}

export function mapRecurringInterestToHistory(leadId: string, input: LeadIntegrationInput): CrmLeadHistoryInsert {
  return {
    lead_id: leadId,
    user_id: null,
    action: "heber_reis_interest_received",
    description: input.interest.property_reference
      ? `Novo interesse recebido pelo site Heber Reis: ${input.interest.property_reference}`
      : "Novo contato recebido pelo site Heber Reis",
    old_status: null,
    new_status: null
  };
}

export function mapCanonicalInterestToProposal(leadId: string, input: LeadIntegrationInput): ProposedCrmInterestInsert {
  return {
    request_id: input.request_id,
    lead_id: leadId,
    source_system: "heber-reis-imoveis",
    source_channel: input.source.channel,
    source_campaign: input.source.campaign,
    property_id: input.interest.property_id,
    property_reference: input.interest.property_reference,
    property_url: input.interest.property_url,
    message: input.interest.message,
    consent_text_version: input.privacy.consent_text_version,
    occurred_at: input.occurred_at
  };
}
