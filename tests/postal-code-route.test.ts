import assert from "node:assert/strict";
import test from "node:test";
import { createPostalCodeGetHandler } from "../src/lib/postal-code-route.ts";

const authorized = async () => ({ status: "authorized" as const, userId: "admin" });

test("normaliza o CEP e devolve o endereço do ViaCEP", async () => {
  let providerUrl = "";
  const handler = createPostalCodeGetHandler({
    getAccess: authorized,
    fetchProvider: async (input) => {
      providerUrl = String(input);
      return Response.json({
        logradouro: "Avenida Guedner",
        bairro: "Jardim Aclimação",
        localidade: "Maringá",
        uf: "PR"
      });
    }
  });

  const response = await handler(new Request("http://localhost/api/admin/postal-code?cep=87050-120"));
  assert.equal(response.status, 200);
  assert.match(providerUrl, /87050120/);
  assert.deepEqual(await response.json(), {
    street: "Avenida Guedner",
    neighborhood: "Jardim Aclimação",
    city: "Maringá",
    state: "PR"
  });
});

test("diferencia CEP inexistente de indisponibilidade", async () => {
  const missing = createPostalCodeGetHandler({
    getAccess: authorized,
    fetchProvider: async () => Response.json({ erro: "true" })
  });
  const unavailable = createPostalCodeGetHandler({
    getAccess: authorized,
    fetchProvider: async () => { throw new Error("network"); }
  });

  const missingResponse = await missing(new Request("http://localhost/api/admin/postal-code?cep=00000000"));
  const unavailableResponse = await unavailable(new Request("http://localhost/api/admin/postal-code?cep=87050120"));
  assert.equal(missingResponse.status, 404);
  assert.match(String((await missingResponse.json()).error), /não encontrado/i);
  assert.equal(unavailableResponse.status, 502);
  assert.match(String((await unavailableResponse.json()).error), /temporariamente indisponível/i);
});

test("rejeita CEP inválido e acesso não autenticado", async () => {
  const handler = createPostalCodeGetHandler({
    getAccess: authorized,
    fetchProvider: async () => Response.json({})
  });
  const anonymous = createPostalCodeGetHandler({
    getAccess: async () => ({ status: "anonymous" as const }),
    fetchProvider: async () => Response.json({})
  });

  assert.equal((await handler(new Request("http://localhost/api/admin/postal-code?cep=123"))).status, 400);
  assert.equal((await anonymous(new Request("http://localhost/api/admin/postal-code?cep=87050120"))).status, 401);
});
