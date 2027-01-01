import assert from "node:assert/strict";
import test from "node:test";
import { availabilityLabel, hasPositiveQuantity, quantityLabel, validCoordinates } from "../src/lib/property-display.ts";

test("traduz todos os estados de disponibilidade", () => {
  assert.equal(availabilityLabel("available"), "Disponível");
  assert.equal(availabilityLabel("reserved"), "Reservado");
  assert.equal(availabilityLabel("sold"), "Vendido");
  assert.equal(availabilityLabel("unavailable"), "Indisponível");
  assert.equal(availabilityLabel("on_request"), "Sob consulta");
  assert.equal(availabilityLabel("unexpected"), "Sob consulta");
});

test("aplica singular e plural nas contagens", () => {
  assert.equal(quantityLabel(1, "banheiro", "banheiros"), "1 banheiro");
  assert.equal(quantityLabel(2, "planta", "plantas"), "2 plantas");
});

test("oculta quantidades nulas e valida coordenadas públicas", () => {
  assert.equal(hasPositiveQuantity(0), false);
  assert.equal(hasPositiveQuantity(1), true);
  assert.deepEqual(validCoordinates(-23.42, -51.93), { latitude: -23.42, longitude: -51.93 });
  assert.equal(validCoordinates(95, -51.93), null);
  assert.equal(validCoordinates("", ""), null);
});
