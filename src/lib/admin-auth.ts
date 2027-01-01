import "server-only";
import { redirect } from "next/navigation";
import { createServerAuthClient } from "@/lib/supabase/server";

export type AdminAccess =
  | { status: "anonymous" }
  | { status: "forbidden"; userId: string; email?: string }
  | { status: "authorized"; userId: string; email?: string };

export async function getAdminAccess(): Promise<AdminAccess> {
  const supabase = await createServerAuthClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  if (error || !userId) return { status: "anonymous" };

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (adminError) throw new Error("Não foi possível validar a autorização administrativa.", { cause: adminError });
  const email = typeof claims?.email === "string" ? claims.email : undefined;
  return admin ? { status: "authorized", userId, email } : { status: "forbidden", userId, email };
}

export async function requireAdmin() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") redirect("/admin/login");
  if (access.status === "forbidden") redirect("/admin/nao-autorizado");
  return access;
}
