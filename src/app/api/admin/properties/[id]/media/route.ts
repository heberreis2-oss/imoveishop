import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-auth";
import { revalidatePublicPropertyPages } from "@/lib/property-cache-invalidation";
import { createServerAuthClient } from "@/lib/supabase/server";
import {
  MAX_SOURCE_BYTES,
  isUuid,
  inspectProcessedImage,
  mediaLimit,
  normalizeExternalMediaUrl,
  safeOriginalName,
  type MediaKind,
} from "@/lib/media-validation";

export const runtime = "nodejs";

const failure = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

async function context(id: string) {
  const access = await getAdminAccess();
  if (access.status === "anonymous")
    return { response: failure("Sessão expirada.", 401) };
  if (access.status !== "authorized")
    return { response: failure("Acesso não autorizado.", 403) };
  if (!isUuid(id)) return { response: failure("Imóvel inválido.") };
  const supabase = await createServerAuthClient();
  const { data: property, error } = await supabase
    .from("properties")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (error || !property)
    return { response: failure("Imóvel não encontrado.", 404) };
  return { supabase };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await context(id);
  if ("response" in auth) return auth.response;
  const kind = request.headers.get("x-media-kind") as MediaKind;
  if (kind !== "photo" && kind !== "floor_plan")
    return failure("Tipo de mídia inválido.");
  const declaredType = request.headers.get("content-type")?.split(";")[0] ?? "";
  const expectedType = kind === "photo" ? "image/webp" : "image/png";
  if (declaredType !== expectedType) return failure("A imagem não foi processada no formato seguro esperado.", 415);
  const declaredSize = Number(request.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_SOURCE_BYTES)
    return failure("O arquivo excede 12 MB.", 413);

  const replaceId = request.headers.get("x-replace-media-id");
  const { data: replacing } =
    replaceId && isUuid(replaceId)
      ? await auth.supabase
          .from("property_media")
          .select("id,kind,storage_bucket,storage_path")
          .eq("id", replaceId)
          .eq("property_id", id)
          .maybeSingle()
      : { data: null };
  if (replaceId && (!replacing || replacing.kind !== kind))
    return failure("Mídia para substituição inválida.", 404);
  const { count, error: countError } = await auth.supabase
    .from("property_media")
    .select("id", { count: "exact", head: true })
    .eq("property_id", id)
    .eq("kind", kind);
  if (countError)
    return failure("Não foi possível validar o limite de mídias.", 500);
  if (!replacing && (count ?? 0) >= mediaLimit(kind))
    return failure(`Limite de ${mediaLimit(kind)} imagens atingido.`);

  const source = Buffer.from(await request.arrayBuffer());
  if (!source.length || source.length > MAX_SOURCE_BYTES)
    return failure("Arquivo vazio ou acima de 12 MB.", 413);
  const output = inspectProcessedImage(source, kind);
  if (!output) return failure("A imagem processada é inválida ou contém metadados não permitidos.", 415);
  const { extension, mime, width, height } = output;
  const bucket = kind === "photo" ? "property-photos" : "property-floor-plans";
  const path = `${id}/${randomUUID()}.${extension}`;
  let decodedName = "imagem";
  try {
    decodedName = decodeURIComponent(request.headers.get("x-file-name") ?? "imagem");
  } catch {
    return failure("Nome de arquivo inválido.");
  }
  const originalName = safeOriginalName(decodedName);
  const { data: last } = await auth.supabase
    .from("property_media")
    .select("sort_order,is_cover")
    .eq("property_id", id)
    .eq("kind", kind)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { error: uploadError } = await auth.supabase.storage
    .from(bucket)
    .upload(path, source, {
      contentType: mime,
      upsert: false,
    cacheControl: "300",
    });
  if (uploadError) return failure("Falha ao armazenar a imagem.", 502);
  if (replacing) {
    const { data: media, error: updateError } = await auth.supabase
      .from("property_media")
      .update({
        storage_bucket: bucket,
        storage_path: path,
        original_name: originalName,
        mime_type: mime,
        file_size: source.length,
        width,
        height,
      })
      .eq("id", replacing.id)
      .eq("property_id", id)
      .select(
        "id,kind,original_name,file_size,width,height,sort_order,is_cover,is_public",
      )
      .single();
    if (updateError) {
      await auth.supabase.storage.from(bucket).remove([path]);
      return failure(
        "Falha ao substituir a imagem; o arquivo original foi preservado.",
        500,
      );
    }
    const { error: oldFileError } = await auth.supabase.storage
      .from(replacing.storage_bucket)
      .remove([replacing.storage_path]);
    const { data: signed } = await auth.supabase.storage
      .from(bucket)
      .createSignedUrl(path, 3600);
    revalidatePublicPropertyPages(revalidatePath);
    return NextResponse.json({
      ...media,
      preview_url: signed?.signedUrl,
      warning: oldFileError
        ? "O arquivo anterior requer limpeza de órfãos."
        : undefined,
    });
  }
  const isCover = kind === "photo" && !last?.length;
  const { data: media, error: insertError } = await auth.supabase
    .from("property_media")
    .insert({
      property_id: id,
      kind,
      storage_bucket: bucket,
      storage_path: path,
      original_name: originalName,
      mime_type: mime,
      file_size: source.length,
      width,
      height,
      sort_order: (last?.[0]?.sort_order ?? -1) + 1,
      is_cover: isCover,
      is_public: false,
    })
    .select(
      "id,kind,original_name,file_size,width,height,sort_order,is_cover,is_public",
    )
    .single();
  if (insertError) {
    await auth.supabase.storage.from(bucket).remove([path]);
    return failure("Falha ao registrar a imagem; o arquivo foi removido.", 500);
  }
  const { data: signed } = await auth.supabase.storage
    .from(bucket)
    .createSignedUrl(path, 3600);
  revalidatePublicPropertyPages(revalidatePath);
  return NextResponse.json(
    { ...media, preview_url: signed?.signedUrl },
    { status: 201 },
  );
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await context(id);
  if ("response" in auth) return auth.response;
  const body = (await request.json().catch(() => null)) as null | {
    action?: string;
    mediaId?: string;
    orderedIds?: string[];
    title?: string;
    url?: string;
    contentType?: "video" | "virtual_tour";
  };
  if (!body) return failure("Requisição inválida.");
  if (body.action === "cover" && body.mediaId && isUuid(body.mediaId)) {
    const { data: target } = await auth.supabase
      .from("property_media")
      .select("id,kind")
      .eq("id", body.mediaId)
      .eq("property_id", id)
      .maybeSingle();
    if (!target || target.kind !== "photo")
      return failure("A capa deve ser uma fotografia.");
    const { error: clearError } = await auth.supabase
      .from("property_media")
      .update({ is_cover: false })
      .eq("property_id", id)
      .eq("kind", "photo");
    if (clearError) return failure("Não foi possível alterar a capa.", 500);
    const { error } = await auth.supabase
      .from("property_media")
      .update({ is_cover: true })
      .eq("id", body.mediaId)
      .eq("property_id", id);
    if (error) return failure("Não foi possível alterar a capa.", 500);
    const { data: photos } = await auth.supabase.from("property_media").select("id").eq("property_id", id).eq("kind", "photo").order("sort_order");
    const ordered = [body.mediaId, ...(photos ?? []).map(item => item.id).filter(mediaId => mediaId !== body.mediaId)];
    for (const [sort_order, mediaId] of ordered.entries()) await auth.supabase.from("property_media").update({ sort_order }).eq("id", mediaId).eq("property_id", id);
    revalidatePublicPropertyPages(revalidatePath);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "visibility" && body.mediaId && isUuid(body.mediaId)) {
    const requested = body as typeof body & { isPublic?: boolean };
    const { data, error } = await auth.supabase
      .from("property_media")
      .update({ is_public: Boolean(requested.isPublic) })
      .eq("id", body.mediaId)
      .eq("property_id", id)
      .select("id,is_public")
      .maybeSingle();
    if (error || !data) return failure("Não foi possível alterar a visibilidade.", 500);
    revalidatePublicPropertyPages(revalidatePath);
    return NextResponse.json({ ok: true, is_public: data.is_public });
  }
  if (
    body.action === "reorder" &&
    Array.isArray(body.orderedIds) &&
    body.orderedIds.every(isUuid)
  ) {
    const { data: owned } = await auth.supabase
      .from("property_media")
      .select("id")
      .eq("property_id", id)
      .in("id", body.orderedIds);
    if ((owned?.length ?? 0) !== body.orderedIds.length)
      return failure("A lista contém mídia de outro imóvel.", 403);
    for (const [sort_order, mediaId] of body.orderedIds.entries()) {
      const { error } = await auth.supabase
        .from("property_media")
        .update({ sort_order })
        .eq("id", mediaId)
        .eq("property_id", id);
      if (error) return failure("Não foi possível persistir a ordem.", 500);
    }
    revalidatePublicPropertyPages(revalidatePath);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "external") {
    const contentType =
      body.contentType === "virtual_tour" ? "virtual_tour" : "video";
    const url = normalizeExternalMediaUrl(body.url ?? "", contentType);
    if (!url)
      return failure(
        contentType === "video"
          ? "Informe uma URL válida do YouTube."
          : "Provedor de tour não autorizado.",
      );
    const { data: rows } = await auth.supabase
      .from("property_videos")
      .select("sort_order")
      .eq("property_id", id)
      .order("sort_order", { ascending: false })
      .limit(1);
    const { data, error } = await auth.supabase
      .from("property_videos")
      .insert({
        property_id: id,
        external_url: url,
        title: body.title?.trim().slice(0, 120) || null,
        content_type: contentType,
        sort_order: (rows?.[0]?.sort_order ?? -1) + 1,
      })
      .select("*")
      .single();
    if (error)
      return failure("Não foi possível salvar o conteúdo externo.", 500);
    revalidatePublicPropertyPages(revalidatePath);
    return NextResponse.json(data, { status: 201 });
  }
  return failure("Operação inválida.");
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await context(id);
  if ("response" in auth) return auth.response;
  const url = new URL(request.url);
  const mediaId = url.searchParams.get("mediaId");
  const videoId = url.searchParams.get("videoId");
  if (videoId && isUuid(videoId)) {
    const { error } = await auth.supabase
      .from("property_videos")
      .delete()
      .eq("id", videoId)
      .eq("property_id", id);
    if (error) return failure("Não foi possível excluir o link.", 500);
    revalidatePublicPropertyPages(revalidatePath);
    return NextResponse.json({ ok: true });
  }
  if (!mediaId || !isUuid(mediaId)) return failure("Mídia inválida.");
  const { data: media } = await auth.supabase
    .from("property_media")
    .select("storage_bucket,storage_path,is_cover,kind")
    .eq("id", mediaId)
    .eq("property_id", id)
    .maybeSingle();
  if (!media) return failure("Mídia não encontrada.", 404);
  const { error: storageError } = await auth.supabase.storage
    .from(media.storage_bucket)
    .remove([media.storage_path]);
  if (storageError)
    return failure(
      "O arquivo não foi removido; o registro foi preservado.",
      502,
    );
  const { error } = await auth.supabase
    .from("property_media")
    .delete()
    .eq("id", mediaId)
    .eq("property_id", id);
  if (error)
    return failure(
      "Arquivo removido, mas o registro órfão requer limpeza.",
      500,
    );
  if (media.is_cover) {
    const { data: next } = await auth.supabase
      .from("property_media")
      .select("id")
      .eq("property_id", id)
      .eq("kind", "photo")
      .order("sort_order")
      .limit(1);
    if (next?.[0])
      await auth.supabase
        .from("property_media")
        .update({ is_cover: true })
        .eq("id", next[0].id)
        .eq("property_id", id);
  }
  revalidatePublicPropertyPages(revalidatePath);
  return NextResponse.json({ ok: true });
}
