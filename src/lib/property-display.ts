export const availabilityLabels = {
  available: "Disponível",
  reserved: "Reservado",
  sold: "Vendido",
  unavailable: "Indisponível",
  on_request: "Sob consulta",
} as const;

export type AvailabilityLabel = (typeof availabilityLabels)[keyof typeof availabilityLabels];

export function availabilityLabel(value: unknown): AvailabilityLabel {
  const key = String(value ?? "");
  return availabilityLabels[key as keyof typeof availabilityLabels] ?? "Sob consulta";
}

export function quantityLabel(value: unknown, singular: string, plural: string) {
  const quantity = Number(value);
  const safeQuantity = Number.isFinite(quantity) ? quantity : 0;
  return `${safeQuantity} ${safeQuantity === 1 ? singular : plural}`;
}

export function hasPositiveQuantity(value: unknown) {
  if (value === null || value === undefined || value === "") return false;
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity > 0;
}

export function validCoordinates(latitude: unknown, longitude: unknown) {
  if (latitude === null || latitude === undefined || latitude === "" || longitude === null || longitude === undefined || longitude === "") return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { latitude: lat, longitude: lng };
}
