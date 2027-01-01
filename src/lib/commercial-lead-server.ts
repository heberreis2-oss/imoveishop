import "server-only";
import { HttpCrmLeadAdapter, isCrmIntegrationEnabled, type CrmLeadTransport } from "./crm-integration/client.ts";
import { consoleSafeLogger } from "./crm-integration/logger.ts";
import { createSiteLeadService, type PublicPropertyInterestResolver } from "./crm-integration/site-service.ts";
import { findPublishedPropertyInterestById } from "./property-repository.ts";
import { absoluteUrl } from "./seo.ts";

const properties: PublicPropertyInterestResolver = {
  async findPublished(propertyId) {
    let property;
    try {
      property = await findPublishedPropertyInterestById(propertyId);
    } catch (error) {
      consoleSafeLogger.error({ event: "commercial_property_resolution_failed", errorClass: error instanceof Error ? error.name : "unknown_error" });
      throw new Error("property_resolution_failed", { cause: error });
    }
    return property ? {
      id: property.id,
      reference: property.reference,
      url: absoluteUrl(`/imoveis/${encodeURIComponent(property.slug)}`)
    } : null;
  }
};

const transport: CrmLeadTransport = {
  async send(input, idempotencyKey) {
    const endpoint = process.env.CRM_INTEGRATION_URL;
    const keyId = process.env.CRM_INTEGRATION_KEY_ID;
    const secret = process.env.CRM_INTEGRATION_HMAC_SECRET;
    if (!endpoint || !keyId || !secret) throw new Error("Configuração server-side da integração ausente.");
    try {
      return await new HttpCrmLeadAdapter({ endpoint, keyId, secret, logger: consoleSafeLogger }).send(input, idempotencyKey);
    } catch (error) {
      consoleSafeLogger.error({ event: "commercial_crm_transport_failed", requestId: input.request_id, errorClass: error instanceof Error ? error.name : "unknown_error" });
      throw new Error("crm_transport_failed", { cause: error });
    }
  }
};

export const submitCommercialLead = createSiteLeadService({
  enabled: () => isCrmIntegrationEnabled(),
  transport,
  properties
});
