import type { Property } from "../data/properties.ts";

// Camada de ajustes manuais dos lançamentos, editável pelo painel admin.
//
// Os lançamentos continuam cadastrados no código (src/data/launches.ts) e as
// fotos em public/lancamentos/. Nada é migrado para o Supabase: guarda-se
// apenas um objeto pequeno de overrides (slug -> campos alterados + oculto)
// em public.site_settings, na chave "launch_overrides". O site público
// aplica essa camada por cima do cadastro.
//
// IMPORTANTE para a conferência diária de preços (DWV): se um lançamento
// tiver preço manual aqui (override.price), esse preço foi definido pelo
// Heber no painel e NÃO deve ser sobrescrito silenciosamente pela rotina.
// Se o valor da DWV divergir do preço manual, a rotina deve apenas reportar
// a divergência ao Heber. Sem override de preço, vale o preço do código,
// que a rotina atualiza normalmente.

export type LaunchOverride = {
  hidden?: boolean;
  title?: string;
  description?: string;
  builder?: string;
  price?: number;
};

export type LaunchOverrides = Record<string, LaunchOverride>;

export const LAUNCH_OVERRIDES_KEY = "launch_overrides";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const cleanText = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;

export function normalizeLaunchOverrides(value: unknown): LaunchOverrides {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: LaunchOverrides = {};
  for (const [slug, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!slugPattern.test(slug) || !raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const entry = raw as Record<string, unknown>;
    const override: LaunchOverride = {};
    if (entry.hidden === true) override.hidden = true;
    const title = cleanText(entry.title, 200);
    if (title) override.title = title;
    const description = cleanText(entry.description, 4000);
    if (description) override.description = description;
    const builder = cleanText(entry.builder, 100);
    if (builder) override.builder = builder;
    const price = typeof entry.price === "number" ? entry.price : Number(entry.price);
    if (Number.isFinite(price) && price > 0) override.price = price;
    if (Object.keys(override).length) result[slug] = override;
  }
  return result;
}

export function launchPriceLabel(price: number): string {
  return `A partir de R$ ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Math.round(price))}`;
}

// Aplica os overrides: ocultos somem, campos editados substituem os do código.
export function applyLaunchOverrides(items: Property[], overrides: LaunchOverrides): Property[] {
  return items.flatMap((item) => {
    const override = overrides[item.slug];
    if (!override) return [item];
    if (override.hidden) return [];
    return [{
      ...item,
      ...(override.title ? { title: override.title } : {}),
      ...(override.description ? { description: override.description } : {}),
      ...(override.builder ? { builder: override.builder } : {}),
      ...(override.price ? { price: override.price, priceLabel: launchPriceLabel(override.price) } : {}),
    }];
  });
}

export type LaunchEditedFields = { title: string; description: string; builder: string; price: number };

// Compara o que o Heber salvou no painel com o cadastro do código e guarda
// só o que difere. Voltar um campo ao valor original remove o override dele.
export function diffLaunchOverride(original: Property, edited: LaunchEditedFields, hidden: boolean): LaunchOverride {
  const override: LaunchOverride = {};
  if (hidden) override.hidden = true;
  if (edited.title.trim() && edited.title.trim() !== original.title) override.title = edited.title.trim().slice(0, 200);
  if (edited.description.trim() && edited.description.trim() !== original.description) override.description = edited.description.trim().slice(0, 4000);
  if (edited.builder.trim() && edited.builder.trim() !== (original.builder ?? "")) override.builder = edited.builder.trim().slice(0, 100);
  if (Number.isFinite(edited.price) && edited.price > 0 && edited.price !== original.price) override.price = edited.price;
  return override;
}

// Aceita "385000", "385.000", "385000,00", "R$ 385.000,00" etc.
export function parseLaunchPrice(value: string): number | null {
  const cleaned = value.replace(/[R$\s]/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(cleaned)
      ? cleaned.replace(/\./g, "")
      : cleaned;
  const price = Number(normalized);
  return Number.isFinite(price) && price > 0 ? price : null;
}
