import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-auth";
import { inspectProcessedImage } from "@/lib/media-validation";
import { normalizeProfile } from "@/lib/professional-profile";
import { createServerAuthClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
async function context() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return { response: fail("Sessão expirada.", 401) };
  if (access.status !== "authorized") return { response: fail("Acesso não autorizado.", 403) };
  return { supabase: await createServerAuthClient() };
}
function refresh() { revalidatePath("/", "layout"); }

export async function PUT(request: Request) {
  const auth = await context(); if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Dados inválidos.");
  const profile = normalizeProfile(body);
  if (!/^\S+@\S+\.\S+$/.test(profile.email)) return fail("Informe um e-mail válido.");
  if (profile.whatsapp.length < 12) return fail("Informe o WhatsApp com DDD e código do país.");
  const value = { name: profile.name, title: profile.title, creci: profile.creci, whatsapp: profile.whatsapp, email: profile.email, region: profile.region, photoPath: profile.photoPath };
  const { error } = await auth.supabase.from("site_settings").upsert({ key: "professional_profile", value, is_public: true, updated_at: new Date().toISOString() });
  if (error) return fail("Não foi possível salvar. Verifique se a migração de configurações foi aplicada.", 503);
  refresh(); return NextResponse.json(normalizeProfile(value));
}

export async function POST(request: Request) {
  const auth = await context(); if ("response" in auth) return auth.response;
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || !inspectProcessedImage(bytes, "photo")) return fail("A imagem processada é inválida ou excede 5 MB.", 415);
  const { data: current } = await auth.supabase.from("site_settings").select("value").eq("key", "professional_profile").maybeSingle();
  const previous = normalizeProfile(current?.value);
  const path = `profile/${crypto.randomUUID()}.webp`;
  const { error: uploadError } = await auth.supabase.storage.from("site-assets").upload(path, bytes, { contentType: "image/webp", upsert: false });
  if (uploadError) return fail("Não foi possível enviar a foto. Verifique se a migração foi aplicada.", 503);
  const value = { ...previous, photoPath: path, photoUrl: undefined };
  const { error } = await auth.supabase.from("site_settings").upsert({ key: "professional_profile", value, is_public: true, updated_at: new Date().toISOString() });
  if (error) { await auth.supabase.storage.from("site-assets").remove([path]); return fail("A foto não pôde ser vinculada ao perfil.", 500); }
  if (previous.photoPath) await auth.supabase.storage.from("site-assets").remove([previous.photoPath]);
  refresh(); return NextResponse.json(normalizeProfile(value), { status: 201 });
}

export async function DELETE() {
  const auth = await context(); if ("response" in auth) return auth.response;
  const { data: current } = await auth.supabase.from("site_settings").select("value").eq("key", "professional_profile").maybeSingle();
  const previous = normalizeProfile(current?.value);
  const value = { ...previous, photoPath: null, photoUrl: undefined };
  const { error } = await auth.supabase.from("site_settings").upsert({ key: "professional_profile", value, is_public: true, updated_at: new Date().toISOString() });
  if (error) return fail("Não foi possível remover a foto.", 500);
  if (previous.photoPath) await auth.supabase.storage.from("site-assets").remove([previous.photoPath]);
  refresh(); return NextResponse.json(normalizeProfile(value));
}
