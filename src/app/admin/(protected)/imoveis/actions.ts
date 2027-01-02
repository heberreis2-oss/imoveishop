"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { archiveManualProperty, deleteManualProperty, saveManualProperty, type PropertyFormData } from "@/lib/admin-properties";
import { parseCoordinate } from "@/lib/geocoding";
import { revalidatePublicPropertyPages } from "@/lib/property-cache-invalidation";
import { normalizePropertySlug } from "@/lib/property-identifiers";
import { publicationStatusForIntent, propertyFieldLabels, requiredPropertyFields } from "@/lib/property-form-validation";

export type PropertyActionState = { ok: boolean; message?: string; propertyId?: string; publicationStatus?: string; errors?: Record<string,string> };

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const checked = (form: FormData, name: string) => form.get(name) === "on" || form.get(name) === "true";
const numberValid = (value: string, positive = false) => !value || (Number.isFinite(Number(value)) && Number(value) >= (positive ? 0.01 : 0));

export async function savePropertyAction(_: PropertyActionState, form: FormData): Promise<PropertyActionState> {
  const intent = text(form, "intent") || "save";
  const currentStatus = text(form, "current_publication_status") || "draft";
  const publicationStatus = publicationStatusForIntent(intent, currentStatus);
  if (!publicationStatus) return { ok:false, message:"Ação de publicação inválida." };
  const errors: Record<string,string> = {};
  for (const field of requiredPropertyFields) if (!text(form, field)) errors[field] = `${propertyFieldLabels[field]} é obrigatório.`;
  const numeric = ["price","condominium_fee","property_tax","private_area","total_area","built_area","land_area","frontage","depth","floor_number","bedrooms","suites","bathrooms","half_bathrooms","parking_spaces"];
  for (const field of numeric) if (!numberValid(text(form, field), field.includes("area"))) errors[field] = "Informe um valor válido.";
  const latitude = text(form,"latitude");
  const longitude = text(form,"longitude");

  if (Boolean(latitude) !== Boolean(longitude)) {
    errors.latitude = "Informe as duas coordenadas.";
    errors.longitude = "Informe as duas coordenadas.";
  }

  if (latitude && parseCoordinate(latitude, -90, 90) === null) {
    errors.latitude = "Use decimal entre -90 e 90, com ponto e até 6 casas.";
  }

  if (longitude && parseCoordinate(longitude, -180, 180) === null) {
    errors.longitude = "Use decimal entre -180 e 180, com ponto e até 6 casas.";
  }

  const postalCode = text(form, "postal_code").replace(/\D/g, "");
  const slug = text(form, "slug");
  if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.slug = "Use apenas letras minúsculas, números e hífens.";
  if (postalCode && postalCode.length !== 8) errors.postal_code = "O CEP deve possuir 8 dígitos.";
  if (text(form,"state").length !== 2) errors.state = "Use a sigla com 2 letras.";
  if (Object.keys(errors).length) return { ok:false, message:"Revise os campos destacados.", errors };

  const street = text(form,"street");
  const publicAddress = [street, text(form,"street_number"), text(form,"neighborhood"), text(form,"city"), text(form,"state").toUpperCase()].filter(Boolean).join(", ");
  const payload: PropertyFormData = {
    id:text(form,"id"), title:text(form,"title"), reference_code:text(form,"reference_code"),
    slug:text(form,"slug") || normalizePropertySlug(text(form,"title")),
    property_type_id:text(form,"property_type_id"), category_id:text(form,"category_id"), purpose:text(form,"purpose"), modality:text(form,"modality"),
    description:text(form,"description"), differentials:text(form,"differentials"), city:text(form,"city"), state:text(form,"state").toUpperCase(),
    neighborhood:text(form,"neighborhood"), postal_code:postalCode, street, street_number:text(form,"street_number"), complement:text(form,"complement"),
    latitude:text(form,"latitude"), longitude:text(form,"longitude"), show_public_address:checked(form,"show_public_address"), public_address:publicAddress,
    private_area:text(form,"private_area"), total_area:text(form,"total_area"), bedrooms:text(form,"bedrooms"), suites:text(form,"suites"), bathrooms:text(form,"bathrooms"), parking_spaces:text(form,"parking_spaces"),
    built_area:text(form,"built_area"), land_area:text(form,"land_area"), frontage:text(form,"frontage"), depth:text(form,"depth"), floor_number:text(form,"floor_number"), half_bathrooms:text(form,"half_bathrooms"),
    price:text(form,"price"), condominium_fee:text(form,"condominium_fee"), property_tax:text(form,"property_tax"),
    price_prefix:text(form,"price_prefix"), construction_stage:text(form,"construction_stage"), development_id:text(form,"development_id"), terrain_profile:text(form,"terrain_profile"), documentation_notes:text(form,"documentation_notes"),
    furnished:text(form,"furnished"), deeded:text(form,"deeded"), registered:text(form,"registered"),
    custom_private:text(form,"custom_private"), custom_condominium:text(form,"custom_condominium"), custom_rooms:text(form,"custom_rooms"), custom_other:text(form,"custom_other"), proximities:text(form,"proximities"),
    accepts_financing:checked(form,"accepts_financing"), accepts_exchange:checked(form,"accepts_exchange"), commercial_notes:text(form,"commercial_notes"), terms_public:checked(form,"terms_public"),
    availability:text(form,"availability"), publication_status:publicationStatus, feature_ids:form.getAll("feature_ids").map(String),
  };
  try {
    const saved = await saveManualProperty(payload);
    const propertyId = saved.id;
    revalidatePath("/admin"); revalidatePath("/admin/imoveis"); revalidatePublicPropertyPages(revalidatePath);
    const messages:Record<string,string>={draft:"Imóvel salvo como rascunho.",review:"Imóvel enviado para revisão.",published:"Imóvel publicado com sucesso.",archived:"Imóvel arquivado."};
    return { ok:true, propertyId, publicationStatus:saved.publicationStatus, message:intent === "save" ? "Alterações salvas com sucesso." : messages[publicationStatus] };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    const message = /duplicate key/i.test(detail) ? "Código de referência ou URL já está em uso." : detail || "Não foi possível salvar o imóvel.";
    return { ok:false, message };
  }
}

export async function archivePropertyAction(_: PropertyActionState, form: FormData): Promise<PropertyActionState> {
  const id = text(form,"id");
  try { await archiveManualProperty(id); revalidatePath("/admin"); revalidatePath("/admin/imoveis"); revalidatePublicPropertyPages(revalidatePath); return { ok:true, message:"Imóvel arquivado." }; }
  catch { return { ok:false, message:"Não foi possível arquivar o imóvel." }; }
}

export async function deletePropertyAction(_: PropertyActionState, form: FormData): Promise<PropertyActionState> {
  const id = text(form,"id");
  try { await deleteManualProperty(id); }
  catch (error) { return { ok:false, message: error instanceof Error ? error.message : "Não foi possível excluir o imóvel." }; }
  revalidatePath("/admin"); revalidatePath("/admin/imoveis"); revalidatePublicPropertyPages(revalidatePath);
  if (text(form,"redirect")==="1") redirect("/admin/imoveis");
  return { ok:true, message:"Imóvel excluído definitivamente." };
}
