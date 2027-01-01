export const BUSINESS_OPTIONS = ["Compra", "Investimentos imobiliários", "Imóveis de terceiros"] as const;

export const PROPERTY_TYPE_OPTIONS = [
  "Casa", "Apartamento", "Sobrado", "Kitnet", "Studio", "Loft", "Cobertura", "Terreno",
  "Galpão", "Sala comercial", "Salão comercial", "Comercial", "Rural"
] as const;

export const BASE_CITY_OPTIONS = ["Maringá", "Sarandi", "Paiçandu"] as const;

export function mergeFilterOptions(preferred: readonly string[], available: readonly string[]) {
  const normalized = new Map<string, string>();
  for (const item of [...preferred, ...available]) {
    const value = item.trim();
    if (value) normalized.set(value.toLocaleLowerCase("pt-BR"), value);
  }
  return [...normalized.values()];
}
