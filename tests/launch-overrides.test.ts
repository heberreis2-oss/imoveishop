import assert from "node:assert/strict";
import test from "node:test";
import { launches } from "../src/data/launches.ts";
import {
  applyLaunchOverrides,
  diffLaunchOverride,
  launchPriceLabel,
  normalizeLaunchOverrides,
  parseLaunchPrice,
} from "../src/lib/launch-overrides.ts";

const sample = launches[0];

test("normalizeLaunchOverrides descarta lixo e mantém só campos válidos", () => {
  assert.deepEqual(normalizeLaunchOverrides(null), {});
  assert.deepEqual(normalizeLaunchOverrides("x"), {});
  assert.deepEqual(
    normalizeLaunchOverrides({
      "be-dumont": { hidden: true, price: 390000, title: " Novo nome ", extra: 1 },
      "Slug Inválido": { hidden: true },
      elevvo: { price: -5, builder: "  " },
      "flow-home": "não é objeto",
    }),
    { "be-dumont": { hidden: true, title: "Novo nome", price: 390000 } },
  );
});

test("applyLaunchOverrides oculta e substitui campos editados", () => {
  const visible = applyLaunchOverrides(launches, {
    [sample.slug]: { hidden: true },
    [launches[1].slug]: { title: "Título editado", builder: "Outra", price: 123456.78 },
  });
  assert.equal(visible.length, launches.length - 1);
  assert.ok(!visible.some((item) => item.slug === sample.slug));
  const edited = visible.find((item) => item.slug === launches[1].slug)!;
  assert.equal(edited.title, "Título editado");
  assert.equal(edited.builder, "Outra");
  assert.equal(edited.price, 123456.78);
  assert.equal(edited.priceLabel, "A partir de R$ 123.457");
  // Sem override, o cadastro do código passa intacto.
  assert.equal(visible.find((item) => item.slug === launches[2].slug), launches[2]);
});

test("diffLaunchOverride guarda só o que difere do código", () => {
  const same = { title: sample.title, description: sample.description, builder: sample.builder ?? "", price: sample.price };
  assert.deepEqual(diffLaunchOverride(sample, same, false), {});
  assert.deepEqual(diffLaunchOverride(sample, same, true), { hidden: true });
  assert.deepEqual(
    diffLaunchOverride(sample, { ...same, price: sample.price + 1000, title: "Outro" }, false),
    { title: "Outro", price: sample.price + 1000 },
  );
});

test("parseLaunchPrice aceita formatos brasileiros", () => {
  assert.equal(parseLaunchPrice("385000"), 385000);
  assert.equal(parseLaunchPrice("385.000"), 385000);
  assert.equal(parseLaunchPrice("R$ 385.000,00"), 385000);
  assert.equal(parseLaunchPrice("1.453.949,86"), 1453949.86);
  assert.equal(parseLaunchPrice(""), null);
  assert.equal(parseLaunchPrice("abc"), null);
  assert.equal(parseLaunchPrice("0"), null);
});

test("launchPriceLabel segue o padrão do cadastro", () => {
  assert.equal(launchPriceLabel(385000), "A partir de R$ 385.000");
  assert.equal(launchPriceLabel(1453949.86), "A partir de R$ 1.453.950");
});
