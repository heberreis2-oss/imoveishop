import { launchCrmPropertyIds, launches } from "../data/launches.ts";
import { isUuidV4, normalizeBrazilianPhone, normalizeEmail } from "./crm-integration/validation.ts";
import type { LeadSourceChannel } from "./crm-integration/types.ts";
import type { SiteLeadSubmission } from "./crm-integration/site-service.ts";

export const COMMERCIAL_PURPOSES = ["property-interest", "visit", "launch", "buy", "invest", "sell", "general"] as const;
export type CommercialPurpose = (typeof COMMERCIAL_PURPOSES)[number];
export const COMMERCIAL_PURPOSE_LABELS: Record<CommercialPurpose, string> = {
  "property-interest": "Interesse em imóvel",
  visit: "Agendar uma visita",
  launch: "Conhecer um lançamento",
  buy: "Comprar um imóvel",
  invest: "Investir em imóveis",
  sell: "Vender meu imóvel",
  general: "Outros assuntos"
};

export type CommercialLeadPayload = {
  submission_id: string;
  name: string;
  phone: string;
  email?: string;
  message?: string;
  purpose: CommercialPurpose;
  property_id?: string;
  page_path: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  consent: boolean;
  consent_text_version: string;
  website?: string;
  form_started_at: number;
};

export type CommercialField = "name" | "phone" | "email" | "message" | "purpose" | "property_id" | "consent" | "form";
export type CommercialParseResult =
  | { ok: true; submission: SiteLeadSubmission }
  | { ok: false; fields: Partial<Record<CommercialField, string>> };

const PURPOSES = new Set<string>(COMMERCIAL_PURPOSES);
const KEYS = new Set([
  "submission_id", "name", "phone", "email", "message", "purpose", "property_id", "page_path",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "consent",
  "consent_text_version", "website", "form_started_at"
]);
const CONTROL = /[\u0000-\u001f\u007f]/u;

function text(value: unknown, max: number, required = false) {
  if (value === undefined || value === null || value === "") return required ? null : undefined;
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFKC").trim().replace(/\s+/gu, " ");
  return normalized.length >= (required ? 2 : 1) && normalized.length <= max && !CONTROL.test(normalized) ? normalized : null;
}

function trackingLine(label: string, value: string | undefined) {
  return value ? `${label}: ${value}` : null;
}

function internalPagePath(value: unknown) {
  if (typeof value !== "string" || value.length < 1 || value.length > 2_048 || CONTROL.test(value)) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("#")) return null;
  try {
    const url = new URL(value, "https://site-interno.invalid");
    if (url.origin !== "https://site-interno.invalid") return null;
    const path = url.pathname;
    if (path === "/" || /^\/imoveis\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$/u.test(path)) return path;
  } catch {
    return null;
  }
  return null;
}

export function parseCommercialLeadPayload(value: unknown): CommercialParseResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, fields: { form: "Dados inválidos." } };
  const raw = value as Record<string, unknown>;
  if (Object.keys(raw).some((key) => !KEYS.has(key))) return { ok: false, fields: { form: "Dados inválidos." } };

  const fields: Partial<Record<CommercialField, string>> = {};
  const name = text(raw.name, 120, true);
  const phone = normalizeBrazilianPhone(raw.phone);
  const email = raw.email === undefined || raw.email === "" ? undefined : normalizeEmail(raw.email);
  const message = text(raw.message, 800);
  const purpose = typeof raw.purpose === "string" && PURPOSES.has(raw.purpose) ? raw.purpose as CommercialPurpose : null;
  const propertyId = raw.property_id === undefined || raw.property_id === "" ? undefined : raw.property_id;
  const pagePath = internalPagePath(raw.page_path);
  const consentVersion = text(raw.consent_text_version, 40, true);
  const tracking = {
    source: text(raw.utm_source, 100), medium: text(raw.utm_medium, 100), campaign: text(raw.utm_campaign, 100),
    content: text(raw.utm_content, 100), term: text(raw.utm_term, 100)
  };

  if (!isUuidV4(raw.submission_id)) fields.form = "Identificador de envio inválido.";
  if (!name) fields.name = "Informe seu nome.";
  if (!phone) fields.phone = "Informe um telefone brasileiro válido.";
  if (raw.email !== undefined && raw.email !== "" && !email) fields.email = "Informe um e-mail válido.";
  if (raw.message !== undefined && raw.message !== "" && !message) fields.message = "A mensagem deve ter até 800 caracteres.";
  if (!purpose) fields.purpose = "Selecione a finalidade do contato.";
  if (!pagePath) fields.form = "Página de origem inválida.";
  if (raw.consent !== true || !consentVersion) fields.consent = "É necessário concordar com o uso dos dados para atendimento.";
  const propertyPurpose = purpose === "property-interest" || purpose === "visit" || purpose === "launch";
  // Lançamentos cadastrados em código não têm UUID do Supabase: só são aceitos
  // se o id existir na lista conhecida e a página for a do próprio empreendimento.
  const launch = typeof propertyId === "string" ? launches.find((item) => item.id === propertyId) : undefined;
  const launchPageMatches = launch !== undefined && pagePath !== null &&
    pagePath.replace(/\/$/u, "") === `/imoveis/${launch.slug}`;
  if ((propertyPurpose && !isUuidV4(propertyId) && !launchPageMatches) || (!propertyPurpose && propertyId !== undefined)) {
    fields.property_id = "Imóvel de interesse inválido.";
  }
  if (Object.values(tracking).some((item) => item === null)) fields.form = "Parâmetros de origem inválidos.";
  if (typeof raw.form_started_at !== "number" || !Number.isFinite(raw.form_started_at)) fields.form = "Tempo do formulário inválido.";
  if (Object.keys(fields).length) return { ok: false, fields };

  const context = [
    message,
    "[Contexto comercial]",
    `Finalidade: ${COMMERCIAL_PURPOSE_LABELS[purpose!]}`,
    ...(launch ? [`Empreendimento: ${launch.title}`, `Referência: ${launch.reference}`] : []),
    `Página: ${pagePath}`,
    trackingLine("UTM source", tracking.source ?? undefined),
    trackingLine("UTM medium", tracking.medium ?? undefined),
    trackingLine("UTM campaign", tracking.campaign ?? undefined),
    trackingLine("UTM content", tracking.content ?? undefined),
    trackingLine("UTM term", tracking.term ?? undefined)
  ].filter(Boolean).join("\n");
  // Lançamento em código segue pelo mesmo canal dos imóveis prontos
  // ("property-contact"), com o UUID estável do empreendimento e a
  // identificação (nome + referência) resolvida no servidor. É a referência
  // que entra no resumo do CRM e no alerta do Telegram; pelo canal geral ela
  // ia nula e o lead chegava sem dizer qual era o empreendimento.
  const launchCrmId = launch ? launchCrmPropertyIds[launch.slug] : undefined;
  const channel: LeadSourceChannel = propertyPurpose ? "property-contact" : "general-contact";
  const launchName = launch ? launch.title.split(" — ")[0] : undefined;

  return {
    ok: true,
    submission: {
      submissionId: raw.submission_id as string,
      name: name!, phone: phone!, ...(email ? { email } : {}), message: context,
      ...(launch && launchCrmId
        ? { propertyInterest: { id: launchCrmId, reference: `${launchName} (${launch.reference})`, url: `https://imoveishop.com.br/imoveis/${launch.slug}` } }
        : propertyId ? { propertyId: propertyId as string } : {}),
      channel, consent: true, consentTextVersion: consentVersion!,
      ...(tracking.campaign ? { campaign: tracking.campaign } : {}),
      honeypot: typeof raw.website === "string" ? raw.website : "invalid",
      formStartedAt: raw.form_started_at as number
    }
  };
}
