"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import {
  createManualLaunchAction,
  type CreateLaunchActionState,
} from "@/app/admin/(protected)/lancamentos/actions";
import { processImageForUpload } from "@/lib/client-image-processing";

// Botão + formulário "Adicionar lançamento". Dentro de um grupo, a construtora
// já vem preenchida (editável); no topo da página, vem em branco para uma
// construtora nova. Ao salvar, o lançamento entra no site na hora e as fotos
// sobem para o Storage pelo mesmo caminho dos imóveis prontos.
export function AddLaunchForm({ builder = "" }: { builder?: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function uploadPhotos(propertyId: string, files: File[]): Promise<string[]> {
    const failures: string[] = [];
    for (const file of files.slice(0, 30)) {
      try {
        const processed = await processImageForUpload(file, "photo");
        const response = await fetch(`/api/admin/properties/${propertyId}/media`, {
          method: "POST",
          headers: {
            "Content-Type": processed.type,
            "X-Media-Kind": "photo",
            "X-File-Name": encodeURIComponent(file.name),
          },
          body: processed,
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          failures.push(`${file.name}: ${data.error || "falha no upload"}`);
        }
      } catch (error) {
        failures.push(`${file.name}: ${error instanceof Error ? error.message : "falha ao processar"}`);
      }
    }
    return failures;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const photos = form.getAll("photos").filter((item): item is File => item instanceof File && item.size > 0);
    form.delete("photos");
    const initial: CreateLaunchActionState = { ok: false };
    const result = await createManualLaunchAction(initial, form);
    if (!result.ok || !result.propertyId) {
      setMessage({ ok: false, text: result.message || "Não foi possível adicionar o lançamento." });
      setBusy(false);
      return;
    }
    const failures = photos.length ? await uploadPhotos(result.propertyId, photos) : [];
    setBusy(false);
    if (failures.length) {
      setMessage({
        ok: false,
        text: `Lançamento publicado, mas ${failures.length} foto(s) falharam (${failures[0]}). Você pode enviar de novo em Editar.`,
      });
    } else {
      setMessage({ ok: true, text: "Lançamento publicado no site." });
      formRef.current?.reset();
      setOpen(false);
    }
    router.refresh();
  }

  return (
    <div className="admin-add-launch">
      <button type="button" className="admin-primary-button admin-add-launch-button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <Plus /> Adicionar lançamento
      </button>
      {message && <p className={`admin-launch-message ${message.ok ? "success" : "error"}`}>{message.text}</p>}
      {open && (
        <form ref={formRef} className="admin-launch-form admin-add-launch-form" onSubmit={onSubmit}>
          <label>Nome do empreendimento*<input name="title" required maxLength={120} placeholder="Ex.: Residencial Aurora" /></label>
          <label>Construtora*<input name="builder" required maxLength={100} defaultValue={builder} placeholder="Nome da construtora" /></label>
          <label>Preço a partir de (R$)*<input name="price" required inputMode="decimal" placeholder="Ex.: 385.000" /></label>
          <label>Etapa*
            <select name="stage" defaultValue="em-obras">
              <option value="em-obras">Em obras</option>
              <option value="entregue">Entregue</option>
            </select>
          </label>
          <label>Bairro<input name="neighborhood" maxLength={100} placeholder="Ex.: Zona 01" /></label>
          <label>Cidade*<input name="city" required maxLength={80} defaultValue="Maringá" /></label>
          <label>Dormitórios<input name="bedrooms" type="number" min="0" max="30" step="1" /></label>
          <label>Suítes<input name="suites" type="number" min="0" max="30" step="1" /></label>
          <label>Vagas<input name="parking_spaces" type="number" min="0" max="30" step="1" /></label>
          <label>Área privativa (m²)<input name="private_area" inputMode="decimal" placeholder="Ex.: 72,5" /></label>
          <label className="span-2">Descrição*<textarea name="description" required rows={4} maxLength={4000} placeholder="Conte sobre o empreendimento, localização, lazer e previsão de entrega." /></label>
          <label className="span-2">Fotos<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple /><small>Até 30 fotos. A primeira vira a capa. Sem foto, o lançamento entra mesmo assim e você envia depois em Editar.</small></label>
          <div className="admin-add-launch-actions">
            <button type="submit" className="admin-primary-button" disabled={busy}>{busy ? "Publicando..." : "Publicar lançamento"}</button>
            <button type="button" onClick={() => setOpen(false)} disabled={busy}>Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}
