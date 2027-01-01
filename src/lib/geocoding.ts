export type GeocodeRequest = {
  street: string;
  houseNumber: string;
  neighborhood?: string;
  city: string;
  state: string;
  postcode?: string;
};

export type GeoapifyResult = {
  lat?: unknown;
  lon?: unknown;
  formatted?: unknown;
  housenumber?: unknown;
  result_type?: unknown;
  rank?: {
    confidence?: unknown;
    confidence_building_level?: unknown;
    match_type?: unknown;
  };
};

const COMPONENT_LIMIT = 120;
const POSTCODE_PATTERN = /^\d{8}$/;

function cleanComponent(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function parseGeocodeRequest(value: unknown): GeocodeRequest | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const candidate = value as Record<string, unknown>;
  const allowed = new Set([
    "street",
    "houseNumber",
    "neighborhood",
    "city",
    "state",
    "postcode"
  ]);

  if (Object.keys(candidate).some((key) => !allowed.has(key))) return null;

  const request = {
    street: cleanComponent(candidate.street),
    houseNumber: cleanComponent(candidate.houseNumber),
    neighborhood: cleanComponent(candidate.neighborhood),
    city: cleanComponent(candidate.city),
    state: cleanComponent(candidate.state).toUpperCase(),
    postcode: cleanComponent(candidate.postcode).replace(/\D/g, "")
  };

  const components = Object.values(request);
  if (components.some((component) => component.length > COMPONENT_LIMIT)) return null;
  if (!request.street || !request.houseNumber || !request.city) return null;
  if (!/^[A-Z]{2}$/.test(request.state)) return null;
  if (request.postcode && !POSTCODE_PATTERN.test(request.postcode)) return null;

  return request;
}

function normalizeHouseNumber(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function classifyGeoapifyResult(
  result: GeoapifyResult,
  requestedHouseNumber: string
) {
  const latitude = typeof result.lat === "number" ? result.lat : Number.NaN;
  const longitude = typeof result.lon === "number" ? result.lon : Number.NaN;

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 ||
    longitude < -180 || longitude > 180
  ) return null;

  const confidence =
    typeof result.rank?.confidence === "number" ? result.rank.confidence : 0;
  const buildingConfidence =
    typeof result.rank?.confidence_building_level === "number"
      ? result.rank.confidence_building_level
      : 0;
  const matchType =
    typeof result.rank?.match_type === "string" ? result.rank.match_type : "unknown";
  const resultType = typeof result.result_type === "string" ? result.result_type : "unknown";
  const returnedHouseNumber =
    typeof result.housenumber === "string" ? result.housenumber.trim() : "";
  const numberMatches = Boolean(returnedHouseNumber) &&
    normalizeHouseNumber(returnedHouseNumber) === normalizeHouseNumber(requestedHouseNumber);
  const exact =
    numberMatches &&
    confidence >= 0.9 &&
    buildingConfidence >= 0.8 &&
    ["full_match", "match_by_building"].includes(matchType) &&
    ["building", "amenity"].includes(resultType);

  return {
    latitude,
    longitude,
    formatted: typeof result.formatted === "string" ? result.formatted : "",
    confidence,
    buildingConfidence,
    matchType,
    resultType,
    returnedHouseNumber,
    exact
  };
}

export const DECIMAL_COORDINATE_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d{1,6})?$/;

export function parseCoordinate(
  value: string,
  minimum: number,
  maximum: number
) {
  const clean = value.trim();
  if (!clean || !DECIMAL_COORDINATE_PATTERN.test(clean)) return null;
  const coordinate = Number(clean);
  return Number.isFinite(coordinate) && coordinate >= minimum && coordinate <= maximum
    ? coordinate
    : null;
}
