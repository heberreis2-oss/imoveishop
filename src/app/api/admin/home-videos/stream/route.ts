import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-auth";
import { createServerAuthClient } from "@/lib/supabase/server";
import { requestVideoObject } from "@/lib/r2-video-storage";

export const runtime = "nodejs";
export async function GET(request: Request) {
  const access = await getAdminAccess();
  if (access.status !== "authorized") return NextResponse.json({ error: "Acesso não autorizado." }, { status: access.status === "anonymous" ? 401 : 403 });
  const position = Number(new URL(request.url).searchParams.get("position"));
  if (![1, 2, 3].includes(position)) return NextResponse.json({ error: "Posição inválida." }, { status: 400 });
  const { data } = await (await createServerAuthClient()).from("home_videos").select("object_key").eq("position", position).maybeSingle();
  if (!data?.object_key) return NextResponse.json({ error: "Vídeo não encontrado." }, { status: 404 });
  const upstream = await requestVideoObject(data.object_key, "GET", request.headers.get("range") ?? undefined);
  const headers = new Headers(upstream.headers); headers.set("content-type", "video/mp4"); headers.set("cache-control", "private, no-store");
  return new Response(upstream.body, { status: upstream.status, headers });
}
