type Access =
  | { status: "anonymous" }
  | { status: "forbidden"; userId: string }
  | { status: "authorized"; userId: string };

type Dependencies = {
  getAccess: () => Promise<Access>;
  fetchProvider: typeof fetch;
};

type ViaCepResponse = {
  erro?: boolean | string;
  logradouro?: unknown;
  bairro?: unknown;
  localidade?: unknown;
  uf?: unknown;
};

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff"
};

function json(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function createPostalCodeGetHandler(dependencies: Dependencies) {
  return async function GET(request: Request) {
    try {
      const access = await dependencies.getAccess();
      if (access.status !== "authorized") {
        return json(
          { error: "Acesso não autorizado." },
          access.status === "anonymous" ? 401 : 403
        );
      }

      const postalCode = new URL(request.url).searchParams.get("cep")?.replace(/\D/g, "") ?? "";
      if (!/^\d{8}$/.test(postalCode)) {
        return json({ error: "Informe um CEP com 8 dígitos." }, 400);
      }

      let response: Response;
      try {
        response = await dependencies.fetchProvider(
          `https://viacep.com.br/ws/${postalCode}/json/`,
          { cache: "no-store", signal: AbortSignal.timeout(10_000) }
        );
      } catch (error) {
        if (error instanceof Error && error.name === "TimeoutError") {
          return json({ error: "A consulta do CEP excedeu o tempo de resposta. Preencha o endereço manualmente." }, 504);
        }
        return json({ error: "Serviço de CEP temporariamente indisponível. Preencha o endereço manualmente." }, 502);
      }

      if (!response.ok) {
        return json({ error: "Serviço de CEP temporariamente indisponível. Preencha o endereço manualmente." }, 502);
      }

      let data: ViaCepResponse;
      try {
        data = await response.json() as ViaCepResponse;
      } catch {
        return json({ error: "O serviço de CEP retornou uma resposta inválida. Preencha o endereço manualmente." }, 502);
      }

      if (data.erro === true || data.erro === "true") {
        return json({ error: "CEP não encontrado. Confira os números ou preencha o endereço manualmente." }, 404);
      }

      const street = text(data.logradouro);
      const neighborhood = text(data.bairro);
      const city = text(data.localidade);
      const state = text(data.uf).toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) {
        return json({ error: "O serviço de CEP retornou dados incompletos. Preencha o endereço manualmente." }, 502);
      }

      return json({ street, neighborhood, city, state }, 200);
    } catch {
      return json({ error: "Não foi possível consultar o CEP. Preencha o endereço manualmente." }, 500);
    }
  };
}
