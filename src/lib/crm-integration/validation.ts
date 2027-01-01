import type { LeadIntegrationInput, LeadSourceChannel } from "./types.ts";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,189}\.[^\s@]{2,63}$/u;
const CHANNELS = new Set<LeadSourceChannel>(["property-contact", "general-contact", "whatsapp-intent"]);

type ParseResult =
  | { ok: true; value: LeadIntegrationInput }
  | { ok: false; code: "unknown_field" | "validation_failed" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]) {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key));
}

function normalizeText(value: unknown, minimum: number, maximum: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFKC").trim().replace(/\s+/gu, " ");
  if (normalized.length < minimum || normalized.length > maximum || CONTROL_CHARACTERS.test(normalized)) return null;
  return normalized;
}

function normalizeMultilineText(value: unknown, minimum: number, maximum: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFKC").replace(/\r\n?/gu, "\n").trim()
    .split("\n").map((line) => line.trim().replace(/[\t ]+/gu, " ")).join("\n");
  if (normalized.length < minimum || normalized.length > maximum || CONTROL_CHARACTERS.test(normalized)) return null;
  return normalized;
}

export function isUuidV4(value: unknown): value is string {
  return typeof value === "string" && UUID_V4.test(value);
}

export function normalizeBrazilianPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFKC").trim();
  if (/[a-z]/iu.test(normalized) || /(?:ext|ramal)/iu.test(normalized)) return null;
  if (!/^[+\d\s().-]+$/u.test(normalized)) return null;

  let digits = normalized.replace(/\D/gu, "");
  if (normalized.startsWith("+") && !normalized.startsWith("+55")) return null;
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.length !== 10 && digits.length !== 11) return null;
  if (digits.startsWith("0") || /^([0-9])\1+$/u.test(digits)) return null;
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) return null;
  return `+55${digits}`;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFKC").trim();
  if (normalized.length > 254 || CONTROL_CHARACTERS.test(normalized) || !EMAIL.test(normalized)) return null;
  const separator = normalized.lastIndexOf("@");
  return `${normalized.slice(0, separator)}@${normalized.slice(separator + 1).toLowerCase()}`;
}

export function parseLeadIntegrationInput(value: unknown): ParseResult {
  if (!isRecord(value)) return { ok: false, code: "validation_failed" };
  if (!hasOnlyKeys(value, ["request_id", "occurred_at", "source", "contact", "interest", "privacy"])) {
    return { ok: false, code: "unknown_field" };
  }
  const { source, contact, interest, privacy } = value;
  if (!isRecord(source) || !isRecord(contact) || !isRecord(interest) || !isRecord(privacy)) {
    return { ok: false, code: "validation_failed" };
  }
  if (!hasOnlyKeys(source, ["system", "channel", "campaign"]) ||
      !hasOnlyKeys(contact, ["name", "phone", "email"]) ||
      !hasOnlyKeys(interest, ["property_id", "property_reference", "property_url", "message"]) ||
      !hasOnlyKeys(privacy, ["consent", "consent_text_version"])) {
    return { ok: false, code: "unknown_field" };
  }

  const name = normalizeText(contact.name, 2, 120);
  const phone = contact.phone === undefined ? undefined : normalizeBrazilianPhone(contact.phone);
  const email = contact.email === undefined ? undefined : normalizeEmail(contact.email);
  const campaign = source.campaign === null ? null : normalizeText(source.campaign, 1, 100);
  const message = interest.message === null ? null : normalizeMultilineText(interest.message, 1, 2_000);
  const reference = interest.property_reference === null ? null : normalizeText(interest.property_reference, 1, 80);
  const consentVersion = normalizeText(privacy.consent_text_version, 1, 40);
  const occurredAt = typeof value.occurred_at === "string" ? new Date(value.occurred_at) : null;
  const propertyId = interest.property_id;
  const propertyUrl = interest.property_url;

  if (!isUuidV4(value.request_id) || !occurredAt || Number.isNaN(occurredAt.valueOf()) ||
      source.system !== "heber-reis-imoveis" || typeof source.channel !== "string" || !CHANNELS.has(source.channel as LeadSourceChannel) ||
      (source.campaign !== null && campaign === null) || !name ||
      (contact.phone !== undefined && phone === null) || (contact.email !== undefined && email === null) || (!phone && !email) ||
      (interest.message !== null && message === null) || (interest.property_reference !== null && reference === null) ||
      (propertyId !== null && !isUuidV4(propertyId)) || privacy.consent !== true || !consentVersion) {
    return { ok: false, code: "validation_failed" };
  }

  if (source.channel === "property-contact") {
    if (propertyId === null || reference === null || typeof propertyUrl !== "string") return { ok: false, code: "validation_failed" };
  } else if (propertyId !== null || reference !== null || propertyUrl !== null) {
    return { ok: false, code: "validation_failed" };
  }

  if (propertyUrl !== null) {
    try {
      const url = new URL(propertyUrl);
      if (url.protocol !== "https:" || url.username || url.password || url.hash) return { ok: false, code: "validation_failed" };
    } catch {
      return { ok: false, code: "validation_failed" };
    }
  }

  return {
    ok: true,
    value: {
      request_id: value.request_id,
      occurred_at: occurredAt.toISOString(),
      source: { system: "heber-reis-imoveis", channel: source.channel as LeadSourceChannel, campaign },
      contact: { name, ...(phone ? { phone } : {}), ...(email ? { email } : {}) },
      interest: { property_id: propertyId as string | null, property_reference: reference, property_url: propertyUrl as string | null, message },
      privacy: { consent: true, consent_text_version: consentVersion }
    }
  };
}
