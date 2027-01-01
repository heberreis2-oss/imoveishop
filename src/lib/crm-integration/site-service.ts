import type { CrmLeadTransport } from "./client.ts";
import type { LeadIntegrationInput, LeadIntegrationResponse, LeadSourceChannel } from "./types.ts";
import { parseLeadIntegrationInput } from "./validation.ts";

export type SiteLeadSubmission = {
  submissionId: string;
  name: string;
  phone?: string;
  email?: string;
  message?: string;
  propertyId?: string;
  // Interesse já resolvido no servidor (lançamentos em código, sem registro
  // no Supabase): id UUID estável, referência identificada e URL pública.
  propertyInterest?: PublicPropertyInterest;
  channel: LeadSourceChannel;
  consent: boolean;
  consentTextVersion: string;
  campaign?: string;
  honeypot?: string;
  formStartedAt: number;
};

export type PublicPropertyInterest = {
  id: string;
  reference: string;
  url: string;
};

export interface PublicPropertyInterestResolver {
  findPublished(propertyId: string): Promise<PublicPropertyInterest | null>;
}

type Options = {
  enabled: () => boolean;
  transport: CrmLeadTransport;
  properties: PublicPropertyInterestResolver;
  now?: () => number;
  uuid?: () => string;
  minimumFillTimeMs?: number;
};

function localError(code: "integration_disabled" | "validation_failed"): LeadIntegrationResponse {
  return {
    request_id: null,
    error: {
      code,
      message: code === "integration_disabled"
        ? "O envio de contatos está temporariamente indisponível."
        : "Não foi possível aceitar os dados enviados.",
      retryable: false
    }
  };
}

export function createSiteLeadService(options: Options) {
  return async function submitLead(submission: SiteLeadSubmission): Promise<LeadIntegrationResponse> {
    if (!options.enabled()) return localError("integration_disabled");
    const now = options.now?.() ?? Date.now();
    if ((submission.honeypot ?? "") !== "" || now - submission.formStartedAt < (options.minimumFillTimeMs ?? 1_500)) {
      return localError("validation_failed");
    }

    let property: PublicPropertyInterest | null = null;
    if (submission.channel === "property-contact") {
      if (submission.propertyInterest) {
        property = submission.propertyInterest;
      } else if (submission.propertyId) {
        property = await options.properties.findPublished(submission.propertyId);
        if (!property) return localError("validation_failed");
      } else {
        return localError("validation_failed");
      }
    } else if (submission.propertyId || submission.propertyInterest) {
      return localError("validation_failed");
    }

    const requestId = options.uuid?.() ?? crypto.randomUUID();
    const input: unknown = {
      request_id: requestId,
      occurred_at: new Date(now).toISOString(),
      source: {
        system: "heber-reis-imoveis",
        channel: submission.channel,
        campaign: submission.campaign ?? null
      },
      contact: {
        name: submission.name,
        ...(submission.phone ? { phone: submission.phone } : {}),
        ...(submission.email ? { email: submission.email } : {})
      },
      interest: {
        property_id: property?.id ?? null,
        property_reference: property?.reference ?? null,
        property_url: property?.url ?? null,
        message: submission.message ?? null
      },
      privacy: {
        consent: submission.consent,
        consent_text_version: submission.consentTextVersion
      }
    };
    const parsed = parseLeadIntegrationInput(input);
    if (!parsed.ok) return localError("validation_failed");
    return options.transport.send(parsed.value as LeadIntegrationInput, submission.submissionId);
  };
}
