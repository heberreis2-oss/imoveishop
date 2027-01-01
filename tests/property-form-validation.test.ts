import test from "node:test";
import assert from "node:assert/strict";
import { firstErrorStep, publicationStatusForIntent, requiredPropertyFields } from "../src/lib/property-form-validation.ts";

test("resolve publicação e despublicação a partir da intenção explícita", () => {
  assert.equal(publicationStatusForIntent("published", "draft"), "published");
  assert.equal(publicationStatusForIntent("draft", "published"), "draft");
  assert.equal(publicationStatusForIntent("save", "published"), "published");
  assert.equal(publicationStatusForIntent("invalid", "draft"), null);
});

test("leva o formulário à primeira etapa que contém erro", () => {
  assert.equal(firstErrorStep({ city: "obrigatório", price: "inválido" }), 1);
  assert.equal(firstErrorStep({ description: "obrigatório" }), 0);
});

test("permite referência vazia para geração transacional no banco", () => {
  assert.equal(requiredPropertyFields.includes("reference_code" as never), false);
});
