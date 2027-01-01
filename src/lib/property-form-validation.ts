export const publicationStatuses = ["draft", "review", "published", "archived"] as const;
export type PublicationStatus = (typeof publicationStatuses)[number];

export const requiredPropertyFields = ["title", "property_type_id", "category_id", "purpose", "modality", "description", "city", "state", "availability"] as const;

export const propertyFieldSteps: Record<string, number> = {
  title: 0, reference_code: 0, slug: 0, property_type_id: 0, category_id: 0, purpose: 0, modality: 0, description: 0,
  postal_code: 1, city: 1, state: 1, latitude: 1, longitude: 1,
  private_area: 2, total_area: 2, built_area:2, land_area:2, frontage:2, depth:2, floor_number:2, bedrooms: 2, suites: 2, bathrooms: 2, half_bathrooms:2, parking_spaces: 2,
  price: 3, condominium_fee: 3, property_tax: 3, availability: 3,
};

export const propertyFieldLabels: Record<string, string> = {
  title: "Título", reference_code: "Código de referência", slug: "URL amigável", property_type_id: "Tipo", category_id: "Categoria",
  purpose: "Finalidade", modality: "Modalidade", description: "Descrição", postal_code: "CEP", city: "Cidade", state: "Estado",
  latitude: "Latitude", longitude: "Longitude", private_area: "Área privativa", total_area: "Área total", built_area:"Área construída", land_area:"Área do terreno", frontage:"Frente", depth:"Profundidade", floor_number:"Andar", bedrooms: "Quartos",
  suites: "Suítes", bathrooms: "Banheiros", half_bathrooms:"Lavabos", parking_spaces: "Vagas", price: "Valor comercial", condominium_fee: "Condomínio",
  property_tax: "IPTU", availability: "Disponibilidade",
};

export function publicationStatusForIntent(intent: string, currentStatus: string): PublicationStatus | null {
  const candidate = intent === "save" ? currentStatus : intent;
  return publicationStatuses.includes(candidate as PublicationStatus) ? candidate as PublicationStatus : null;
}

export function firstErrorStep(errors: Record<string, string>): number {
  return Math.min(...Object.keys(errors).map((field) => propertyFieldSteps[field] ?? 5));
}
