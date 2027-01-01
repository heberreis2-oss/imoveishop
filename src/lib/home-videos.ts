import "server-only";
import { createPublicServerClient } from "@/lib/supabase/server";

export type HomeVideoRow = { position: number; object_key: string | null; is_enabled: boolean };

export async function getPublicHomeVideos() {
  try {
    const { data, error } = await createPublicServerClient().from("home_videos").select("position,object_key,is_enabled").eq("is_enabled", true).order("position");
    if (error) return [];
    return (data ?? []) as HomeVideoRow[];
  } catch {
    return [];
  }
}
