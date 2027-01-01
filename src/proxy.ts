import { NextResponse, type NextRequest } from "next/server";
import { copySessionResponse, updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { response, claims } = await updateSession(request);
  const pathname = request.nextUrl.pathname;
  const isPublicAdminRoute =
    pathname === "/admin/login" ||
    pathname === "/admin/nao-autorizado" ||
    pathname === "/admin/auth/callback" ||
    pathname === "/admin/definir-senha";

  if (!isPublicAdminRoute && typeof claims?.sub !== "string") {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return copySessionResponse(response, NextResponse.redirect(loginUrl));
  }

  return response;
}

export const config = { matcher: ["/admin/:path*"] };
