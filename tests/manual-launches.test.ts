import assert from "node:assert/strict";
import test from "node:test";
import {
  manualLaunchStageLabel,
  slugifyLaunch,
  uniqueLaunchSlug,
  validateManualLaunch,
} from "../src/lib/manual-launches.ts";

test("slugifyLaunch remove acentos e normaliza", () => {
  assert.equal(slugifyLaunch("Residencial São José — Torre A"), "residencial-sao-jose-torre-a");
  assert.equal(slugifyLaunch("  OG3  "), "og3");
});

test("uniqueLaunchSlug evita colisão com cadastro existente", () => {
  const taken = new Set(["elevvo", "elevvo-2"]);
  assert.equal(uniqueLaunchSlug("Novo Residencial", taken), "novo-residencial");
  assert.equal(uniqueLaunchSlug("Elevvo", taken), "elevvo-3");
});

test("manualLaunchStageLabel mapeia etapa do formulário", () => {
  assert.equal(manualLaunchStageLabel("em-obras"), "Em obras");
  assert.equal(manualLaunchStageLabel("entregue"), "Pronto");
  assert.equal(manualLaunchStageLabel("outra"), null);
});

test("validateManualLaunch exige campos essenciais", () => {
  const valid = {
    title: "Residencial X", builder: "Construtora Y", price: 500000,
    description: "Descrição", neighborhood: "Zona 01", city: "Maringá",
    stage: "em-obras" as const, bedrooms: 3, suites: 1, parkingSpaces: 2, privateArea: 80,
  };
  assert.equal(validateManualLaunch(valid), null);
  assert.match(validateManualLaunch({ ...valid, title: " " }) ?? "", /nome/);
  assert.match(validateManualLaunch({ ...valid, builder: "" }) ?? "", /construtora/);
  assert.match(validateManualLaunch({ ...valid, price: 0 }) ?? "", /preço/);
  assert.match(validateManualLaunch({ ...valid, bedrooms: -1 }) ?? "", /dormitórios/);
  assert.match(validateManualLaunch({ ...valid, privateArea: 0 }) ?? "", /área/);
});
