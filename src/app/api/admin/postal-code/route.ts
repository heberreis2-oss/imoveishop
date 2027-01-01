import { getAdminAccess } from "@/lib/admin-auth";
import { createPostalCodeGetHandler } from "@/lib/postal-code-route";

export const dynamic = "force-dynamic";

export const GET = createPostalCodeGetHandler({
  getAccess: getAdminAccess,
  fetchProvider: fetch
});
