import type { LeadIntegrationResponse } from "./crm-integration/types.ts";
import { parseCommercialLeadPayload } from "./commercial-lead.ts";
import type { SiteLeadSubmission } from "./crm-integration/site-service.ts";

type Dependencies = { submit: (submission: SiteLeadSubmission) => Promise<LeadIntegrationResponse>; enabled?: () => boolean };
const HEADERS = { "Cache-Control": "private, no-store", "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff" };

function json(body: unknown, status: number) { return Response.json(body, { status, headers: HEADERS }); }

export function createCommercialLeadRoute(dependencies: Dependencies) {
  return async function POST(request: Request) {
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return json({ status: "validation_error", fields: { form: "Formato de envio inválido." } }, 415);
    }
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    if ((origin && origin !== new URL(request.url).origin) || (fetchSite && !["same-origin", "none"].includes(fetchSite))) {
      return json({ status: "error", message: "Origem da solicitação não autorizada." }, 403);
    }
    if (dependencies.enabled && !dependencies.enabled()) {
      return json({ status: "unavailable", message: "O envio pelo site está temporariamente indisponível. Use o WhatsApp para falar com Heber Reis." }, 503);
    }
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > 20_000) return json({ status: "validation_error", fields: { form: "Envio muito grande." } }, 413);
    let raw: unknown;
    try {
      const body = await request.text();
      if (new TextEncoder().encode(body).byteLength > 20_000) return json({ status: "validation_error", fields: { form: "Envio muito grande." } }, 413);
      raw = JSON.parse(body);
    } catch {
      return json({ status: "validation_error", fields: { form: "Dados inválidos." } }, 400);
    }
    const parsed = parseCommercialLeadPayload(raw);
    if (!parsed.ok) return json({ status: "validation_error", fields: parsed.fields }, 400);
    try {
      const result = await dependencies.submit(parsed.submission);
      if ("error" in result) {
        if (result.error.code === "integration_disabled" || result.error.code === "dependency_unavailable") {
          return json({ status: "unavailable", message: "O envio pelo site está temporariamente indisponível. Use o WhatsApp para falar com Heber Reis." }, 503);
        }
        if (result.error.code === "rate_limited") return json({ status: "error", message: "Muitas tentativas. Aguarde antes de enviar novamente." }, 429);
        return json({ status: "error", message: "Não foi possível confirmar o envio. Revise os dados ou use o WhatsApp." }, result.error.retryable ? 503 : 400);
      }
      return json({ status: "success", request_id: result.request_id }, result.status === "created" ? 201 : 200);
    } catch (error) {
      console.error(JSON.stringify({ event: "commercial_lead_route_failed", errorClass: error instanceof Error ? error.name : "unknown_error" }));
      return json({ status: "unavailable", message: "O envio pelo site está temporariamente indisponível. Use o WhatsApp para falar com Heber Reis." }, 503);
    }
  };
}
