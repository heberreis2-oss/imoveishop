import "server-only";
import { createServerAuthClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin-auth";

export const PAGE_SIZE = 10;
export type PropertyFilters = { q?: string; type?: string; purpose?: string; source?: string; availability?: string; status?: string; sort?: string; page?: string };
export type PropertyListItem = { id:string; title:string; reference_code:string; slug:string; price:number|null; purpose:string; modality:string; availability:string; publication_status:string; featured:boolean; updated_at:string; property_type_id:string; property_type_name:string; city:string|null; neighborhood:string|null; source_id:string; source_name:string; source_kind:string };
export type PropertyFormData = Record<string, string | boolean | string[]> & { id?: string };

const one = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export async function getPropertyLookups() {
  await requireAdmin();
  const supabase = await createServerAuthClient();
  const [categories, types, features, sources, developments] = await Promise.all([
    supabase.from("categories").select("id,name").order("name"),
    supabase.from("property_types").select("id,name,slug").order("name"),
    supabase.from("features").select("id,name,kind,section,feature_property_types(property_type_id)").order("name"),
    supabase.from("data_sources").select("id,name,kind").order("name"),
    supabase.from("developments").select("id,name,description,publication_status").order("name"),
  ]);
  if (categories.error || types.error || features.error || sources.error || developments.error) throw new Error("Não foi possível carregar as opções do cadastro.");
  return { categories: categories.data ?? [], types: types.data ?? [], features: features.data ?? [], sources: sources.data ?? [], developments: developments.data ?? [] };
}

export async function listAdminProperties(raw: PropertyFilters) {
  await requireAdmin();
  const supabase = await createServerAuthClient();
  const page = Math.max(1, Number(one(raw.page)) || 1);
  const from = (page - 1) * PAGE_SIZE;
  let query = supabase.from("admin_property_catalog").select("*", { count: "exact" });
  const q = one(raw.q)?.trim();
  if (q) query = query.or(`title.ilike.%${q.replaceAll(",", "")}%,reference_code.ilike.%${q.replaceAll(",", "")}%,city.ilike.%${q.replaceAll(",", "")}%,neighborhood.ilike.%${q.replaceAll(",", "")}%`);
  if (one(raw.type)) query = query.eq("property_type_id", one(raw.type)!);
  if (one(raw.purpose)) query = query.eq("purpose", one(raw.purpose)!);
  if (one(raw.source)) query = query.eq("source_id", one(raw.source)!);
  if (one(raw.availability)) query = query.eq("availability", one(raw.availability)!);
  if (one(raw.status)) query = query.eq("publication_status", one(raw.status)!);
  const sort = one(raw.sort) ?? "updated_desc";
  const sortMap: Record<string, [string, boolean]> = { updated_desc:["updated_at",false], updated_asc:["updated_at",true], price_asc:["price",true], price_desc:["price",false], title_asc:["title",true] };
  const [column, ascending] = sortMap[sort] ?? sortMap.updated_desc;
  const result = await query.order(column, { ascending, nullsFirst: false }).range(from, from + PAGE_SIZE - 1);
  if (result.error) throw new Error("Não foi possível carregar os imóveis.", { cause: result.error });
  return { items: (result.data ?? []) as PropertyListItem[], page, pages: Math.max(1, Math.ceil((result.count ?? 0) / PAGE_SIZE)), total: result.count ?? 0 };
}

export async function getAdminProperty(id: string) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createServerAuthClient();
  const [property, address, terms, featureLinks, mediaResult, videosResult, proximities] = await Promise.all([
    supabase.from("properties").select("*,locations(*),property_types(name),categories(name),data_sources!properties_primary_source_id_fkey(name,kind),property_source_records(external_id)").eq("id", id).maybeSingle(),
    supabase.from("property_addresses").select("*").eq("property_id", id).maybeSingle(),
    supabase.from("commercial_terms").select("*").eq("property_id", id).maybeSingle(),
    supabase.from("property_features").select("feature_id").eq("property_id", id),
    supabase.from("property_media").select("id,kind,storage_bucket,storage_path,original_name,file_size,width,height,sort_order,is_cover,is_public").eq("property_id", id).order("sort_order"),
    supabase.from("property_videos").select("id,external_url,title,sort_order,content_type").eq("property_id", id).order("sort_order"),
    supabase.from("property_proximities").select("name,distance,sort_order").eq("property_id",id).order("sort_order"),
  ]);
  if (property.error || address.error || terms.error || featureLinks.error || mediaResult.error || videosResult.error || proximities.error) throw new Error("Não foi possível carregar o imóvel.");
  if (!property.data) return null;
  const media = await Promise.all((mediaResult.data ?? []).map(async item => {
    const { data } = await supabase.storage.from(item.storage_bucket).createSignedUrl(item.storage_path, 3600);
    return { ...item, preview_url: data?.signedUrl ?? "" };
  }));
  return { ...property.data, address: address.data, terms: terms.data, feature_ids: (featureLinks.data ?? []).map((item) => item.feature_id), media, videos: videosResult.data ?? [], proximities: proximities.data ?? [] };
}

export async function saveManualProperty(payload: PropertyFormData) {
  await requireAdmin();
  const supabase = await createServerAuthClient();
  const { data, error } = await supabase.rpc("admin_save_manual_property", { payload });
  if (error) throw new Error(error.message);
  const id = data as string;
  const optionalNumber = (name:string) => {
    const raw = typeof payload[name] === "string" ? payload[name] : "";
    return raw ? Number(raw) : null;
  };
  const optionalBoolean = (name:string) => payload[name] === "yes" ? true : payload[name] === "no" ? false : null;
  const details = {
    development_id: typeof payload.development_id === "string" && payload.development_id ? payload.development_id : null,
    built_area: optionalNumber("built_area"), land_area: optionalNumber("land_area"), frontage: optionalNumber("frontage"), depth: optionalNumber("depth"),
    floor_number: optionalNumber("floor_number"), half_bathrooms: optionalNumber("half_bathrooms"),
    furnished: optionalBoolean("furnished"), deeded: optionalBoolean("deeded"), registered: optionalBoolean("registered"),
    terrain_profile: typeof payload.terrain_profile === "string" && payload.terrain_profile ? payload.terrain_profile : null,
    documentation_notes: typeof payload.documentation_notes === "string" && payload.documentation_notes ? payload.documentation_notes : null,
    construction_stage: typeof payload.construction_stage === "string" && payload.construction_stage ? payload.construction_stage : null,
    price_prefix: typeof payload.price_prefix === "string" && payload.price_prefix ? payload.price_prefix : null,
  };
  const { error: detailError } = await supabase.from("properties").update(details).eq("id",id);
  if (detailError) throw new Error("O imóvel foi salvo, mas os detalhes complementares não puderam ser gravados.");

  const customSections = [["custom_private","private","feature"],["custom_condominium","condominium","infrastructure"],["custom_rooms","room","feature"],["custom_other","other","differential"]] as const;
  const customIds:string[] = [];
  for (const [field,section,kind] of customSections) {
    const names = typeof payload[field] === "string" ? payload[field].split("\n").map(value=>value.trim()).filter(Boolean).slice(0,30) : [];
    for (const name of names) {
      const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
      if (!slug) continue;
      const { data: feature, error } = await supabase.from("features").upsert({name:name.slice(0,100),slug,kind,section},{onConflict:"slug"}).select("id").single();
      if (error || !feature) throw new Error("Não foi possível cadastrar uma característica adicional.");
      customIds.push(feature.id);
    }
  }
  if (customIds.length) {
    const rows = customIds.map(feature_id=>({property_id:id,feature_id}));
    const { error } = await supabase.from("property_features").upsert(rows,{onConflict:"property_id,feature_id"});
    if (error) throw new Error("Não foi possível vincular as características adicionais.");
    const propertyTypeId = typeof payload.property_type_id === "string" ? payload.property_type_id : "";
    if (propertyTypeId) {
      const typeRows = customIds.map(feature_id=>({feature_id,property_type_id:propertyTypeId}));
      const { error: typeError } = await supabase.from("feature_property_types").upsert(typeRows,{onConflict:"feature_id,property_type_id"});
      if (typeError) throw new Error("Não foi possível limitar as características adicionais ao tipo do imóvel.");
    }
  }

  const proximityLines = typeof payload.proximities === "string" ? payload.proximities.split("\n").map(value=>value.trim()).filter(Boolean).slice(0,30) : [];
  const proximityRows = proximityLines.map((line,index)=>{const [name,...distance]=line.split("|");return {property_id:id,name:name.trim().slice(0,100),distance:distance.join("|").trim().slice(0,60)||null,sort_order:index};}).filter(item=>item.name);
  const { error: clearProximityError } = await supabase.from("property_proximities").delete().eq("property_id",id);
  if (clearProximityError) throw new Error("Não foi possível atualizar as proximidades.");
  if (proximityRows.length) {
    const { error } = await supabase.from("property_proximities").insert(proximityRows);
    if (error) throw new Error("Não foi possível salvar as proximidades.");
  }
  const { data: saved, error: verificationError } = await supabase.from("properties").select("publication_status").eq("id", id).single();
  if (verificationError || !saved) throw new Error("O imóvel foi salvo, mas não foi possível confirmar o status no banco.");
  if (saved.publication_status !== payload.publication_status) throw new Error("O banco não confirmou a alteração de status solicitada.");
  return { id, publicationStatus: saved.publication_status as string };
}

export async function archiveManualProperty(id: string) {
  await requireAdmin();
  const supabase = await createServerAuthClient();
  const { data: source, error: sourceError } = await supabase.from("properties").select("id,data_sources!properties_primary_source_id_fkey(code),property_source_records(external_id)").eq("id", id).maybeSingle();
  if (sourceError || !source) throw new Error("Imóvel não encontrado.");
  const relation = source.data_sources as unknown as { code?: string } | null;
  if (relation?.code !== "manual") throw new Error("Imóveis importados não podem ser arquivados por este módulo.");
  const { error } = await supabase.from("properties").update({ publication_status: "archived", published_at: null }).eq("id", id);
  if (error) throw new Error("Não foi possível arquivar o imóvel.");
}

export async function deleteManualProperty(id: string) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Imóvel não encontrado.");
  const supabase = await createServerAuthClient();
  const { data: source, error: sourceError } = await supabase.from("properties").select("id,data_sources!properties_primary_source_id_fkey(code)").eq("id", id).maybeSingle();
  if (sourceError || !source) throw new Error("Imóvel não encontrado.");
  const relation = source.data_sources as unknown as { code?: string } | null;
  if (relation?.code !== "manual") throw new Error("Imóveis importados não podem ser excluídos por este módulo.");
  const { data: media, error: mediaError } = await supabase.from("property_media").select("storage_bucket,storage_path").eq("property_id", id);
  if (mediaError) throw new Error("Não foi possível listar as fotos do imóvel; nada foi excluído.");
  const byBucket = new Map<string, string[]>();
  for (const item of media ?? []) byBucket.set(item.storage_bucket, [...(byBucket.get(item.storage_bucket) ?? []), item.storage_path]);
  for (const [bucket, paths] of byBucket) {
    const { error: storageError } = await supabase.storage.from(bucket).remove(paths);
    if (storageError) throw new Error("As fotos não foram removidas; o imóvel foi preservado.");
  }
  const { data: deleted, error } = await supabase.from("properties").delete().eq("id", id).select("id");
  if (error || !deleted?.length) throw new Error("Não foi possível excluir o imóvel.");
}
