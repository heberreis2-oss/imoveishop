import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyGeoapifyResult,
  parseCoordinate,
  parseGeocodeRequest
} from "../src/lib/geocoding.ts";

test("valida o corpo estruturado e rejeita CEP ou campos extras", () => {
  assert.deepEqual(parseGeocodeRequest({
    street: " Avenida Brasil ",
    houseNumber: "100",
    neighborhood: "Centro",
    city: "Maringá",
    state: "pr",
    postcode: "87000-000"
  }), {
    street: "Avenida Brasil",
    houseNumber: "100",
    neighborhood: "Centro",
    city: "Maringá",
    state: "PR",
    postcode: "87000000"
  });
  assert.equal(parseGeocodeRequest({ street: "Rua A", houseNumber: "1", city: "Maringá", state: "PR", extra: true }), null);
  assert.equal(parseGeocodeRequest({ street: "Rua A", houseNumber: "1", city: "Maringá", state: "PR", postcode: "123" }), null);
});

test("distingue número exato de resultado aproximado", () => {
  const base = {
    lat: -23.42,
    lon: -51.93,
    housenumber: "100",
    result_type: "building",
    rank: {
      confidence: 0.95,
      confidence_building_level: 0.9,
      match_type: "full_match"
    }
  };

  assert.equal(classifyGeoapifyResult(base, "100")?.exact, true);
  assert.equal(classifyGeoapifyResult({ ...base, housenumber: "102" }, "100")?.exact, false);
  assert.equal(classifyGeoapifyResult({ ...base, result_type: "street" }, "100")?.exact, false);
});

test("aceita somente coordenadas decimais finitas com até seis casas", () => {
  assert.equal(parseCoordinate("-23.420500", -90, 90), -23.4205);
  assert.equal(parseCoordinate("90", -90, 90), 90);
  for (const invalid of ["90.000001", "1,2", "1e2", "+1", "1.1234567", "NaN", ""]) {
    assert.equal(parseCoordinate(invalid, -90, 90), null);
  }
});
