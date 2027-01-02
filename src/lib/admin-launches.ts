import "server-only";
import { launches } from "@/data/launches";
import type { Property } from "@/data/properties";
import { requireAdmin } from "@/lib/admin-auth";
import {
  LAUNCH_OVERRIDES_KEY,
  applyLaunchOverrides,
  diffLaunchOverride,
  normalizeLaunchOverrides,
  type LaunchEditedFields,
  type LaunchOverride,
  type LaunchOverrides,
} from "@/lib/launch-overrides";
import { createServerAuthClient } from "@/lib/supabase/server";

// Gestão dos lançamentos pelo painel, sem migrar o cadastro: os dados e as
// fotos continuam no código/site; aqui só se lê e grava a camada de ajustes
// (site_settings.launch_overrides). Ver src/lib/launch-overrides.ts.

export type AdminLaunchItem = {
  original: Property;
  effective: Property;
  override: LaunchOverride;
  hidden: boolean;
  edited: boolean;
};

async function readOverrides(): Promise<LaunchOverrides> {
  const supabase = await createServerAuthClient();
  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", LAUNCH_OVERRIDES_KEY)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar os ajustes dos lançamentos.");
  return normalizeLaunchOverrides(data?.value);
}

async function writeOverrides(overrides: LaunchOverrides) {
  const supabase = await createServerAuthClient();
  const { error } = await supabase.from("site_settings").upsert({
    key: LAUNCH_OVERRIDES_KEY,
    value: overrides,
    is_public: true,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Não foi possível salvar o ajuste do lançamento.");
}

export async function listAdminLaunches(): Promise<AdminLaunchItem[]> {
  await requireAdmin();
  const overrides = await readOverrides();
  return launches.map((original) => {
    const override = overrides[original.slug] ?? {};
    const [effective] = applyLaunchOverrides([original], { [original.slug]: { ...override, hidden: false } });
    return {
      original,
      effective: effective ?? original,
      override,
      hidden: override.hidden === true,
      edited: Object.keys(override).some((field) => field !== "hidden"),
    };
  });
}

function findLaunch(slug: string): Property {
  const launch = launches.find((item) => item.slug === slug);
  if (!launch) throw new Error("Lançamento não encontrado.");
  return launch;
}

export async function saveLaunchEdits(slug: string, edited: LaunchEditedFields) {
  await requireAdmin();
  const original = findLaunch(slug);
  const overrides = await readOverrides();
  const next = diffLaunchOverride(original, edited, overrides[slug]?.hidden === true);
  if (Object.keys(next).length) overrides[slug] = next;
  else delete overrides[slug];
  await writeOverrides(overrides);
}

export async function setLaunchHidden(slug: string, hidden: boolean) {
  await requireAdmin();
  findLaunch(slug);
  const overrides = await readOverrides();
  const next: LaunchOverride = { ...overrides[slug] };
  if (hidden) next.hidden = true;
  else delete next.hidden;
  if (Object.keys(next).length) overrides[slug] = next;
  else delete overrides[slug];
  await writeOverrides(overrides);
}

export async function resetLaunchOverride(slug: string) {
  await requireAdmin();
  findLaunch(slug);
  const overrides = await readOverrides();
  delete overrides[slug];
  await writeOverrides(overrides);
}
