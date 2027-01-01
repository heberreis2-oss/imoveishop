import { getAdminAccess } from "@/lib/admin-auth";
import { consumeGeocodeRateLimit } from "@/lib/geocode-rate-limit";
import { createGeocodePostHandler } from "@/lib/geocode-route";

export const dynamic = "force-dynamic";

export const POST = createGeocodePostHandler({
  getAccess: getAdminAccess,
  consumeRateLimit: consumeGeocodeRateLimit,
  fetchProvider: fetch,
  getApiKey: () => process.env.GEOAPIFY_API_KEY
});
