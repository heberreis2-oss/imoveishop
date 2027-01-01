import {
  classifyGeoapifyResult,
  parseGeocodeRequest,
  type GeoapifyResult
} from "./geocoding.ts";

type Access =
  | { status: "anonymous" }
  | { status: "forbidden"; userId: string }
  | { status: "authorized"; userId: string };

type Dependencies = {
  getAccess: () => Promise<Access>;
  consumeRateLimit: () => Promise<boolean>;
  fetchProvider: typeof fetch;
  getApiKey: () => string | undefined;
};

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff"
};

function json(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

export function createGeocodePostHandler(dependencies: Dependencies) {
  return async function POST(request: Request) {
    try {
      const access = await dependencies.getAccess();

      if (access.status !== "authorized") {
        return json(
          { error: "Acesso não autorizado." },
          access.status === "anonymous" ? 401 : 403
        );
      }

      if (!(await dependencies.consumeRateLimit())) {
        return json(
          { error: "Limite de consultas atingido. Aguarde antes de tentar novamente." },
          429
        );
      }

      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > 4096) return json({ error: "Requisição inválida." }, 400);
      if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
        return json({ error: "Conteúdo da requisição inválido." }, 400);
      }

      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return json({ error: "Requisição inválida." }, 400);
      }

      const address = parseGeocodeRequest(rawBody);
      if (!address) return json({ error: "Informe um endereço válido e completo." }, 400);

      const apiKey = dependencies.getApiKey();
      if (!apiKey) return json({ error: "Geocodificação não configurada." }, 503);

      const params = new URLSearchParams({
        housenumber: address.houseNumber,
        street: address.street,
        city: address.city,
        state: address.state,
        country: "Brasil",
        format: "json",
        filter: "countrycode:br",
        lang: "pt",
        limit: "1",
        apiKey
      });

      if (address.postcode) params.set("postcode", address.postcode);

      let response: Response;
      try {
        response = await dependencies.fetchProvider(
          `https://api.geoapify.com/v1/geocode/search?${params}`,
          { cache: "no-store", signal: AbortSignal.timeout(10_000) }
        );
      } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
          return json({ error: "O serviço de localização excedeu o tempo de resposta." }, 504);
        }
        return json({ error: "Serviço de localização indisponível." }, 502);
      }

      if (!response.ok) {
        return json(
          { error: response.status === 429
            ? "O provedor atingiu o limite de consultas. Tente mais tarde."
            : "Serviço de localização indisponível." },
          response.status === 429 ? 429 : 502
        );
      }

      let providerData: { results?: GeoapifyResult[] };
      try {
        providerData = await response.json();
      } catch {
        return json({ error: "Resposta inválida do serviço de localização." }, 502);
      }

      const result = providerData.results?.[0];
      const classified = result
        ? classifyGeoapifyResult(result, address.houseNumber)
        : null;

      if (!classified) return json({ error: "Endereço não localizado." }, 404);
      return json(classified, 200);
    } catch {
      return json({ error: "Não foi possível consultar a localização." }, 500);
    }
  };
}
