"use server";

import { revalidatePath } from "next/cache";
import { createManualLaunch, deleteManualLaunch, resetLaunchOverride, saveLaunchEdits, setLaunchHidden, setManualLaunchPublished } from "@/lib/admin-launches";
import type { ManualLaunchStage } from "@/lib/manual-launches";
import { parseLaunchPrice } from "@/lib/launch-overrides";
import { revalidatePublicPropertyPages } from "@/lib/property-cache-invalidation";

export type LaunchActionState = { ok: boolean; message?: string };

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function refresh() {
  revalidatePath("/admin/lancamentos");
  revalidatePublicPropertyPages(revalidatePath);
}

export async function saveLaunchAction(_: LaunchActionState, form: FormData): Promise<LaunchActionState> {
  const slug = text(form, "slug");
  const title = text(form, "title");
  const builder = text(form, "builder");
  const description = text(form, "description");
  const price = parseLaunchPrice(text(form, "price"));
  if (!title) return { ok: false, message: "O nome não pode ficar vazio." };
  if (!builder) return { ok: false, message: "A construtora não pode ficar vazia." };
  if (!description) return { ok: false, message: "A descrição não pode ficar vazia." };
  if (price === null) return { ok: false, message: "Informe um preço válido, ex.: 385.000" };
  try {
    await saveLaunchEdits(slug, { title, builder, description, price });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Não foi possível salvar." };
  }
  refresh();
  return { ok: true, message: "Alterações salvas e já valendo no site." };
}

export async function toggleLaunchHiddenAction(_: LaunchActionState, form: FormData): Promise<LaunchActionState> {
  const slug = text(form, "slug");
  const hidden = text(form, "hidden") === "1";
  try {
    await setLaunchHidden(slug, hidden);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Não foi possível alterar." };
  }
  refresh();
  return { ok: true, message: hidden ? "Lançamento removido do site." : "Lançamento de volta ao site." };
}

export async function resetLaunchAction(_: LaunchActionState, form: FormData): Promise<LaunchActionState> {
  const slug = text(form, "slug");
  try {
    await resetLaunchOverride(slug);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Não foi possível restaurar." };
  }
  refresh();
  return { ok: true, message: "Voltou ao cadastro original." };
}

export type CreateLaunchActionState = { ok: boolean; message?: string; propertyId?: string; slug?: string };

const optionalInt = (form: FormData, name: string) => {
  const raw = text(form, name);
  return raw ? Number(raw) : undefined;
};

export async function createManualLaunchAction(_: CreateLaunchActionState, form: FormData): Promise<CreateLaunchActionState> {
  const price = parseLaunchPrice(text(form, "price"));
  if (price === null) return { ok: false, message: "Informe um preço válido, ex.: 385.000" };
  const areaRaw = text(form, "private_area").replace(",", ".");
  try {
    const created = await createManualLaunch({
      title: text(form, "title"),
      builder: text(form, "builder"),
      price,
      description: text(form, "description"),
      neighborhood: text(form, "neighborhood"),
      city: text(form, "city") || "Maringá",
      stage: text(form, "stage") as ManualLaunchStage,
      bedrooms: optionalInt(form, "bedrooms"),
      suites: optionalInt(form, "suites"),
      parkingSpaces: optionalInt(form, "parking_spaces"),
      privateArea: areaRaw ? Number(areaRaw) : undefined,
    });
    refresh();
    return { ok: true, propertyId: created.id, slug: created.slug, message: "Lançamento publicado no site." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Não foi possível adicionar o lançamento." };
  }
}

export async function toggleManualLaunchAction(_: LaunchActionState, form: FormData): Promise<LaunchActionState> {
  const published = text(form, "published") === "1";
  try {
    await setManualLaunchPublished(text(form, "id"), published);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Não foi possível alterar." };
  }
  refresh();
  return { ok: true, message: published ? "Lançamento de volta ao site." : "Lançamento removido do site." };
}

export async function deleteManualLaunchAction(_: LaunchActionState, form: FormData): Promise<LaunchActionState> {
  try {
    await deleteManualLaunch(text(form, "id"));
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Não foi possível excluir." };
  }
  refresh();
  return { ok: true, message: "Lançamento excluído definitivamente." };
}
