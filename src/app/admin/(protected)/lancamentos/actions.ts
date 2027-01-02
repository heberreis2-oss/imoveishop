"use server";

import { revalidatePath } from "next/cache";
import { resetLaunchOverride, saveLaunchEdits, setLaunchHidden } from "@/lib/admin-launches";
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
