import assert from "node:assert/strict";
import test from "node:test";
import { createGeocodePostHandler } from "../src/lib/geocode-route.ts";

const validBody = {
  street: "Avenida Brasil",
  houseNumber: "100",
  neighborhood: "Centro",
  city: "Maringá",
  state: "PR",
  postcode: "87000000"
};

function request(body: unknown = validBody, headers: HeadersInit = {}) {
  return new Request("http://localhost/api/admin/geocode", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

function setup(overrides: Partial<Parameters<typeof createGeocodePostHandler>[0]> = {}) {
  let rateLimitCalls = 0;
  let providerCalls = 0;
  let providerUrl = "";
  const handler = createGeocodePostHandler({
    getAccess: async () => ({ status: "authorized", userId: "admin" }),
    consumeRateLimit: async () => { rateLimitCalls++; return true; },
    getApiKey: () => "server-secret",
    fetchProvider: async (input) => {
      providerCalls++;
      providerUrl = String(input);
      return Response.json({ results: [{
        lat: -23.42,
        lon: -51.93,
        housenumber: "102",
        formatted: "Avenida Brasil, 102",
        result_type: "building",
        rank: {
          confidence: 0.95,
          confidence_building_level: 0.9,
          match_type: "full_match"
        }
      }] });
    },
    ...overrides
  });
  return {
    handler,
    counters: () => ({ rateLimitCalls, providerCalls, providerUrl })
  };
}

test("exige autenticação e autorização antes de consumir limite", async () => {
  for (const [status, expected] of [["anonymous", 401], ["forbidden", 403]] as const) {
    const { handler, counters } = setup({
      getAccess: async () => status === "anonymous"
        ? { status }
        : { status, userId: "common-user" }
    });
    const response = await handler(request());
    assert.equal(response.status, expected);
    assert.equal(counters().rateLimitCalls, 0);
    assert.equal(counters().providerCalls, 0);
  }
});

test("aplica rate limiting antes da validação e não chama o provedor", async () => {
  const { handler, counters } = setup({ consumeRateLimit: async () => false });
  const response = await handler(request());
  assert.equal(response.status, 429);
  assert.equal(counters().providerCalls, 0);
});

test("rejeita tipo, JSON e entrada inválidos", async () => {
  const scenarios = [
    new Request("http://localhost/api/admin/geocode", { method: "POST", body: "{}" }),
    request("{"),
    request({ ...validBody, state: "Paraná" }),
    request(validBody, { "Content-Length": "4097" })
  ];
  for (const candidate of scenarios) {
    const { handler, counters } = setup();
    const response = await handler(candidate);
    assert.equal(response.status, 400);
    assert.equal(counters().providerCalls, 0);
  }
});

test("mantém a chave no servidor e sinaliza resultado aproximado", async () => {
  const { handler, counters } = setup();
  const response = await handler(request());
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.exact, false);
  assert.equal(data.returnedHouseNumber, "102");
  assert.match(counters().providerUrl, /apiKey=server-secret/);
  assert.doesNotMatch(JSON.stringify(data), /server-secret/);
  assert.equal(response.headers.get("cache-control"), "private, no-store, max-age=0");
});

test("trata configuração ausente, ausência de resultado e falhas do provedor", async () => {
  const cases: Array<[Partial<Parameters<typeof createGeocodePostHandler>[0]>, number]> = [
    [{ getApiKey: () => undefined }, 503],
    [{ fetchProvider: async () => Response.json({ results: [] }) }, 404],
    [{ fetchProvider: async () => new Response("indisponível", { status: 500 }) }, 502],
    [{ fetchProvider: async () => new Response("limite", { status: 429 }) }, 429],
    [{ fetchProvider: async () => { throw new Error("network"); } }, 502]
  ];
  for (const [overrides, expected] of cases) {
    const { handler } = setup(overrides);
    assert.equal((await handler(request())).status, expected);
  }
});
