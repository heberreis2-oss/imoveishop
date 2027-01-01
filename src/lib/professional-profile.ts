import "server-only";
import { cache } from "react";
import { createPublicServerClient } from "@/lib/supabase/server";

export type ProfessionalProfile = {
  name: string;
  title: string;
  creci: string;
  whatsapp: string;
  email: string;
  region: string;
  photoPath: string | null;
  photoUrl: string | null;
};

export const DEFAULT_PROFESSIONAL_PROFILE: ProfessionalProfile = {
  name: "Heber Reis",
  title: "Corretor de Imóveis",
  creci: "CRECI-PR 55693-F",
  whatsapp: "5544999569637",
  email: "heber.reis@yahoo.com.br",
  region: "Maringá e região",
  photoPath: null,
  photoUrl: null,
};

export function normalizeProfile(value: unknown): ProfessionalProfile {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const text = (key: keyof ProfessionalProfile, fallback: string, max: number) =>
    typeof raw[key] === "string" && raw[key].trim() ? raw[key].trim().slice(0, max) : fallback;
  const whatsapp = typeof raw.whatsapp === "string" ? raw.whatsapp.replace(/\D/g, "").slice(0, 15) : DEFAULT_PROFESSIONAL_PROFILE.whatsapp;
  const photoPath = typeof raw.photoPath === "string" && /^profile\/[a-f0-9-]+\.webp$/i.test(raw.photoPath) ? raw.photoPath : null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  return {
    name: text("name", DEFAULT_PROFESSIONAL_PROFILE.name, 100),
    title: text("title", DEFAULT_PROFESSIONAL_PROFILE.title, 100),
    creci: text("creci", DEFAULT_PROFESSIONAL_PROFILE.creci, 50),
    whatsapp: whatsapp || DEFAULT_PROFESSIONAL_PROFILE.whatsapp,
    email: text("email", DEFAULT_PROFESSIONAL_PROFILE.email, 254).toLowerCase(),
    region: text("region", DEFAULT_PROFESSIONAL_PROFILE.region, 100),
    photoPath,
    photoUrl: photoPath && supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/site-assets/${photoPath}` : null,
  };
}

export const getProfessionalProfile = cache(async () => {
  try {
    const supabase = createPublicServerClient();
    const { data } = await supabase.from("site_settings").select("value").eq("key", "professional_profile").eq("is_public", true).maybeSingle();
    return normalizeProfile(data?.value);
  } catch {
    return DEFAULT_PROFESSIONAL_PROFILE;
  }
});
