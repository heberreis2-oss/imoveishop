import "server-only";
import { cache } from "react";
import { LAUNCH_OVERRIDES_KEY, normalizeLaunchOverrides, type LaunchOverrides } from "@/lib/launch-overrides";
import { createPublicServerClient } from "@/lib/supabase/server";

// Lê a camada de ajustes dos lançamentos (ver launch-overrides.ts).
// Qualquer falha retorna vazio: o site mostra o cadastro do código, intacto.
export const getLaunchOverrides = cache(async (): Promise<LaunchOverrides> => {
  try {
    const supabase = createPublicServerClient();
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", LAUNCH_OVERRIDES_KEY)
      .eq("is_public", true)
      .maybeSingle();
    if (error) return {};
    return normalizeLaunchOverrides(data?.value);
  } catch {
    return {};
  }
});
