import { createCommercialLeadRoute } from "@/lib/commercial-lead-route";
import { submitCommercialLead } from "@/lib/commercial-lead-server";
import { isCrmIntegrationEnabled } from "@/lib/crm-integration/client";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

export const POST = createCommercialLeadRoute({ submit: submitCommercialLead, enabled: isCrmIntegrationEnabled });
