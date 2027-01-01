import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-auth";
import { createServerAuthClient } from "@/lib/supabase/server";
import { createVideoObjectKey, MAX_HOME_VIDEO_BYTES, presignVideoUpload, requestVideoObject } from "@/lib/r2-video-storage";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const validPosition = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 3;

async function context() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return { response: fail("Sessão expirada.", 401) };
  if (access.status !== "authorized") return { response: fail("Acesso não autorizado.", 403) };
  return { access, supabase: await createServerAuthClient() };
}

export async function GET() {
  const auth = await context(); if ("response" in auth) return auth.response;
  const { data, error } = await auth.supabase.from("home_videos").select("position,object_key,original_name,mime_type,file_size,is_enabled,updated_at").order("position");
  if (error) return fail("A migração de vídeos ainda não foi aplicada.", 503);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const auth = await context(); if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null) as null | { action?: string; position?: number; fileName?: string; fileSize?: number; objectKey?: string };
  if (!body || !validPosition(body.position)) return fail("Posição inválida.");
  if (body.action === "prepare") {
    if (body.fileSize == null || body.fileSize < 1 || body.fileSize > MAX_HOME_VIDEO_BYTES) return fail("O vídeo deve ter no máximo 20 MB.", 413);
    if (!body.fileName?.toLowerCase().endsWith(".mp4")) return fail("Envie um arquivo MP4.", 415);
    const objectKey = createVideoObjectKey(body.position);
    try { return NextResponse.json({ objectKey, ...presignVideoUpload(objectKey) }); }
    catch { return fail("Cloudflare R2 ainda não está configurado.", 503); }
  }
  if (body.action === "finalize" && body.objectKey?.startsWith(`home/video-${body.position}/`)) {
    let stored: Response;
    try { stored = await requestVideoObject(body.objectKey, "HEAD"); } catch { return fail("Não foi possível validar o upload no R2.", 502); }
    const actualSize = Number(stored.headers.get("content-length") ?? 0);
    if (!stored.ok || actualSize < 1 || actualSize > MAX_HOME_VIDEO_BYTES) {
      await requestVideoObject(body.objectKey, "DELETE").catch(() => undefined);
      return fail("O arquivo enviado é inválido ou excede 20 MB.", 415);
    }
    const { data: previous } = await auth.supabase.from("home_videos").select("object_key").eq("position", body.position).maybeSingle();
    const safeName = (body.fileName ?? "video.mp4").replace(/[^a-zA-Z0-9._ -]/g, "").slice(0, 120) || "video.mp4";
    const { data, error } = await auth.supabase.from("home_videos").upsert({ position: body.position, object_key: body.objectKey, original_name: safeName, mime_type: "video/mp4", file_size: actualSize, is_enabled: true, updated_at: new Date().toISOString(), updated_by: auth.access.userId }).select().single();
    if (error) { await requestVideoObject(body.objectKey, "DELETE").catch(() => undefined); return fail("O arquivo foi removido porque a configuração não pôde ser salva.", 500); }
    if (previous?.object_key && previous.object_key !== body.objectKey) await requestVideoObject(previous.object_key, "DELETE").catch(() => undefined);
    revalidatePath("/");
    return NextResponse.json(data, { status: 201 });
  }
  return fail("Operação inválida.");
}

export async function PATCH(request: Request) {
  const auth = await context(); if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null) as null | { position?: number; isEnabled?: boolean };
  if (!body || !validPosition(body.position) || typeof body.isEnabled !== "boolean") return fail("Alteração inválida.");
  const { data, error } = await auth.supabase.from("home_videos").update({ is_enabled: body.isEnabled, updated_at: new Date().toISOString(), updated_by: auth.access.userId }).eq("position", body.position).not("object_key", "is", null).select().maybeSingle();
  if (error || !data) return fail("Envie um vídeo antes de ativar esta posição.");
  revalidatePath("/"); return NextResponse.json(data);
}

export async function DELETE(request: Request) {
  const auth = await context(); if ("response" in auth) return auth.response;
  const position = Number(new URL(request.url).searchParams.get("position"));
  if (!validPosition(position)) return fail("Posição inválida.");
  const { data } = await auth.supabase.from("home_videos").select("object_key").eq("position", position).maybeSingle();
  if (!data?.object_key) return fail("Vídeo não encontrado.", 404);
  let removed: Response; try { removed = await requestVideoObject(data.object_key, "DELETE"); } catch { return fail("Não foi possível remover o arquivo do R2.", 502); }
  if (!removed.ok && removed.status !== 404) return fail("Não foi possível remover o arquivo do R2.", 502);
  const { error } = await auth.supabase.from("home_videos").update({ object_key: null, original_name: null, mime_type: null, file_size: null, is_enabled: false, updated_at: new Date().toISOString(), updated_by: auth.access.userId }).eq("position", position);
  if (error) return fail("Arquivo removido; a referência requer limpeza administrativa.", 500);
  revalidatePath("/"); return NextResponse.json({ ok: true });
}
