"use server";

import { redirect } from "next/navigation";
import { getAdminAccess } from "@/lib/admin-auth";
import { createServerAuthClient } from "@/lib/supabase/server";

export type LoginState = { message?: string; field?: "email" | "password" };
export type PasswordState = { message?: string };

function safeAdminDestination(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.startsWith("/admin") || value.startsWith("//")) return "/admin";
  if (value === "/admin/login" || value.startsWith("/admin/login?")) return "/admin";
  return value;
}

export async function loginAction(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !email.includes("@")) return { field: "email", message: "Informe um e-mail válido." };
  if (!password) return { field: "password", message: "Informe sua senha." };

  const supabase = await createServerAuthClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: "E-mail ou senha inválidos." };

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
  if (claimsError || !userId) {
    await supabase.auth.signOut();
    return { message: "Não foi possível validar esta sessão." };
  }

  const { data: admin, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (adminError || !admin) {
    await supabase.auth.signOut();
    return { message: "Esta conta não possui autorização administrativa." };
  }

  redirect(safeAdminDestination(formData.get("next")));
}

export async function logoutAction() {
  const supabase = await createServerAuthClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function setInvitedPasswordAction(
  _state: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("passwordConfirmation") ?? "");
  if (password.length < 12) return { message: "Use uma senha com pelo menos 12 caracteres." };
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return { message: "Inclua letras maiúsculas, minúsculas e números." };
  }
  if (password !== confirmation) return { message: "A confirmação não corresponde à senha." };

  const access = await getAdminAccess();
  if (access.status !== "authorized") {
    return { message: "O convite não possui autorização administrativa ativa." };
  }

  const supabase = await createServerAuthClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    return { message: "O convite expirou ou já foi utilizado. Solicite um novo convite." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { message: "Não foi possível definir a senha. Solicite um novo convite." };
  await supabase.auth.signOut();
  redirect("/admin/login?senha=definida");
}
