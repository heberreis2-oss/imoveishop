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
import { deleteManualProperty, saveManualProperty } from "@/lib/admin-properties";
import {
  MANUAL_LAUNCH_STAGES,
  slugifyLaunch,
  uniqueLaunchSlug,
  validateManualLaunch,
  type ManualLaunchInput,
} from "@/lib/manual-launches";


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

// ---------------------------------------------------------------------------
// Lançamentos manuais (adicionados pelo painel): registros reais no Supabase,
// categoria "Lançamentos" + modalidade "launch", vinculados ao empreendimento
// da construtora. Ver src/lib/manual-launches.ts.

export type AdminManualLaunchItem = {
  id: string;
  slug: string;
  reference: string;
  title: string;
  builder: string;
  neighborhood: string;
  priceLabel: string;
  stage: string;
  published: boolean;
  photoUrl: string | null;
};

export async function listManualLaunches(): Promise<AdminManualLaunchItem[]> {
  await requireAdmin();
  const supabase = await createServerAuthClient();
  const { data: category } = await supabase.from("categories").select("id").eq("slug", "lancamentos").maybeSingle();
  if (!category) return [];
  const { data, error } = await supabase
    .from("properties")
    .select("id,slug,reference_code,title,price,price_prefix,construction_stage,publication_status,created_at,locations(neighborhood),developments(builders(name)),property_media(storage_bucket,storage_path,sort_order,is_public,kind)")
    .eq("category_id", category.id)
    .eq("modality", "launch")
    .order("created_at", { ascending: true });
  if (error) throw new Error("Não foi possível carregar os lançamentos adicionados pelo painel.");
  return Promise.all((data ?? []).map(async (row) => {
    const media = (row.property_media ?? [])
      .filter((item) => item.is_public && item.kind === "photo")
      .sort((a, b) => a.sort_order - b.sort_order)[0];
    let photoUrl: string | null = null;
    if (media) {
      const { data: signed } = await supabase.storage.from(media.storage_bucket).createSignedUrl(media.storage_path, 3600);
      photoUrl = signed?.signedUrl ?? null;
    }
    const price = Number(row.price ?? 0);
    return {
      id: row.id,
      slug: row.slug,
      reference: row.reference_code,
      title: row.title,
      builder: (row.developments as unknown as { builders?: { name?: string } } | null)?.builders?.name ?? "Outras construtoras",
      neighborhood: (row.locations as unknown as { neighborhood?: string } | null)?.neighborhood ?? "—",
      priceLabel: price > 0 ? `A partir de R$ ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Math.round(price))}` : "Preço sob consulta",
      stage: row.construction_stage ?? "Em obras",
      published: row.publication_status === "published",
      photoUrl,
    };
  }));
}

async function ensureBuilderAndDevelopment(builderName: string, title: string, slug: string) {
  const supabase = await createServerAuthClient();
  const builderSlug = slugifyLaunch(builderName) || "construtora";
  const { data: existingBuilder } = await supabase.from("builders").select("id,name").eq("slug", builderSlug).maybeSingle();
  let builderId = existingBuilder?.id;
  if (!builderId) {
    const { data: created, error } = await supabase
      .from("builders").insert({ name: builderName.trim(), slug: builderSlug }).select("id").single();
    if (error || !created) throw new Error("Não foi possível cadastrar a construtora.");
    builderId = created.id;
  }
  const { data: existingDevelopment } = await supabase.from("developments").select("id").eq("slug", slug).maybeSingle();
  if (existingDevelopment) return existingDevelopment.id;
  const { data: development, error } = await supabase
    .from("developments")
    .insert({ builder_id: builderId, name: title.trim(), slug, publication_status: "published" })
    .select("id").single();
  if (error || !development) throw new Error("Não foi possível cadastrar o empreendimento.");
  return development.id;
}

export async function createManualLaunch(input: ManualLaunchInput): Promise<{ id: string; slug: string }> {
  await requireAdmin();
  const problem = validateManualLaunch(input);
  if (problem) throw new Error(problem);
  const supabase = await createServerAuthClient();
  const [{ data: category }, { data: type }, { data: existing }] = await Promise.all([
    supabase.from("categories").select("id").eq("slug", "lancamentos").maybeSingle(),
    supabase.from("property_types").select("id").eq("slug", "apartamento").maybeSingle(),
    supabase.from("properties").select("slug"),
  ]);
  if (!category) throw new Error("Categoria Lançamentos não encontrada no cadastro.");
  if (!type) throw new Error("Tipo Apartamento não encontrado no cadastro.");
  const taken = new Set([...launches.map((item) => item.slug), ...(existing ?? []).map((row) => row.slug)]);
  const slug = uniqueLaunchSlug(input.title, taken);
  const developmentId = await ensureBuilderAndDevelopment(input.builder, input.title, slug);
  const number = (value?: number) => (value === undefined ? "" : String(value));
  const saved = await saveManualProperty({
    id: "",
    title: input.title.trim(),
    reference_code: "",
    slug,
    property_type_id: type.id,
    category_id: category.id,
    purpose: "sale",
    modality: "launch",
    description: input.description.trim(),
    differentials: "",
    city: input.city.trim(),
    state: "PR",
    neighborhood: input.neighborhood.trim(),
    postal_code: "",
    street: "", street_number: "", complement: "",
    latitude: "", longitude: "", show_public_address: false, public_address: "",
    private_area: number(input.privateArea), total_area: "",
    bedrooms: number(input.bedrooms), suites: number(input.suites), bathrooms: "",
    parking_spaces: number(input.parkingSpaces),
    built_area: "", land_area: "", frontage: "", depth: "", floor_number: "", half_bathrooms: "",
    price: String(input.price),
    condominium_fee: "", property_tax: "",
    price_prefix: "A partir de",
    construction_stage: MANUAL_LAUNCH_STAGES[input.stage],
    development_id: developmentId,
    terrain_profile: "", documentation_notes: "",
    furnished: "unknown", deeded: "unknown", registered: "unknown",
    custom_private: "", custom_condominium: "", custom_rooms: "", custom_other: "", proximities: "",
    accepts_financing: false, accepts_exchange: false, commercial_notes: "", terms_public: false,
    availability: "available",
    publication_status: "published",
    feature_ids: [],
  });
  return { id: saved.id, slug };
}

export async function setManualLaunchPublished(id: string, published: boolean) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Lançamento não encontrado.");
  const supabase = await createServerAuthClient();
  const { data: property, error: findError } = await supabase
    .from("properties").select("id,modality,development_id").eq("id", id).maybeSingle();
  if (findError || !property || property.modality !== "launch") throw new Error("Lançamento não encontrado.");
  const { error } = await supabase.from("properties")
    .update({ publication_status: published ? "published" : "draft", published_at: published ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error("Não foi possível alterar a publicação do lançamento.");
  // O empreendimento acompanha: fora do site, ele também sai de circulação
  // pública; de volta, volta publicado para a página abrir.
  if (property.development_id) {
    await supabase.from("developments")
      .update({ publication_status: published ? "published" : "draft" })
      .eq("id", property.development_id);
  }
}

export async function deleteManualLaunch(id: string) {
  await requireAdmin();
  const supabase = await createServerAuthClient();
  const { data: property } = await supabase
    .from("properties").select("id,modality,development_id").eq("id", id).maybeSingle();
  if (!property || property.modality !== "launch") throw new Error("Lançamento não encontrado.");
  await deleteManualProperty(id);
  if (property.development_id) {
    await supabase.from("developments").delete().eq("id", property.development_id);
  }
}
