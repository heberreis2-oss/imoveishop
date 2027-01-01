import { NextResponse } from "next/server";
import { createPublicServerClient } from "@/lib/supabase/server";
import { requestVideoObject } from "@/lib/r2-video-storage";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ position: string }> }) {
  const position = Number((await params).position);
  if (![1, 2, 3].includes(position)) return NextResponse.json({ error: "Vídeo inválido." }, { status: 404 });
  const { data } = await createPublicServerClient().from("home_videos").select("object_key").eq("position", position).eq("is_enabled", true).maybeSingle();
  if (!data?.object_key) return NextResponse.json({ error: "Vídeo indisponível." }, { status: 404 });
  try {
    const upstream = await requestVideoObject(data.object_key, "GET", request.headers.get("range") ?? undefined);
    const headers = new Headers();
    for (const name of ["accept-ranges", "content-length", "content-range", "etag", "last-modified"]) {
      const value = upstream.headers.get(name); if (value) headers.set(name, value);
    }
    headers.set("content-type", "video/mp4");
    headers.set("cache-control", "public, max-age=300, stale-while-revalidate=60");
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return NextResponse.json({ error: "Armazenamento de vídeo indisponível." }, { status: 502 });
  }
}
