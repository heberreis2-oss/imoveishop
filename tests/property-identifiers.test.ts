import assert from "node:assert/strict";
import test from "node:test";
import { normalizePropertySlug } from "../src/lib/property-identifiers.ts";

test("normaliza título com acentos e caracteres especiais", () => {
  assert.equal(
    normalizePropertySlug("Apartamento à venda em Maringá"),
    "apartamento-a-venda-em-maringa"
  );
  assert.equal(normalizePropertySlug("  Casa & Jardim — Zona 08!  "), "casa-jardim-zona-08");
});
