import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  publicPropertyRevalidationTargets,
  revalidatePublicPropertyPages,
} from "../src/lib/property-cache-invalidation.ts";

test("invalida somente as páginas públicas que exibem dados de imóveis", () => {
  const calls: Array<[string, "page" | "layout" | undefined]> = [];

  revalidatePublicPropertyPages((path, type) => calls.push([path, type]));

  assert.deepEqual(calls, [
    ["/", undefined],
    ["/imoveis", undefined],
    ["/lancamentos", undefined],
    ["/imoveis/[slug]", "page"],
  ]);
  assert.equal(calls.length, publicPropertyRevalidationTargets.length);
});

test("preço atualizado fica consistente na homepage, catálogo e detalhe", () => {
  let price = "R$ 850.000,00";
  const cache = new Map([
    ["/", price],
    ["/imoveis", price],
    ["/imoveis/casa-teste", price],
  ]);

  price = "R$ 875.000,00";
  revalidatePublicPropertyPages((path, type) => {
    if (path === "/imoveis/[slug]" && type === "page") {
      for (const key of cache.keys()) {
        if (key.startsWith("/imoveis/")) cache.delete(key);
      }
      return;
    }
    cache.delete(path);
  });

  const render = (path: string) => cache.get(path) ?? price;
  assert.equal(render("/"), price);
  assert.equal(render("/imoveis"), price);
  assert.equal(render("/imoveis/casa-teste"), price);
});

test("salvamento, arquivamento e mídia usam a invalidação pública compartilhada", () => {
  const actions = readFileSync(
    new URL("../src/app/admin/(protected)/imoveis/actions.ts", import.meta.url),
    "utf8",
  );
  const mediaRoute = readFileSync(
    new URL("../src/app/api/admin/properties/[id]/media/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(actions, /saveManualProperty[\s\S]*revalidatePublicPropertyPages\(revalidatePath\)/);
  assert.match(actions, /archiveManualProperty[\s\S]*revalidatePublicPropertyPages\(revalidatePath\)/);
  assert.match(mediaRoute, /revalidatePublicPropertyPages\(revalidatePath\)/);
  assert.doesNotMatch(mediaRoute, /function revalidatePublicPropertyPages/);
});
