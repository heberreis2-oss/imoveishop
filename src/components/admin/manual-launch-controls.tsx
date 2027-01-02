"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Eye, EyeOff, FilePenLine, Trash2 } from "lucide-react";
import {
  deleteManualLaunchAction,
  toggleManualLaunchAction,
  type LaunchActionState,
} from "@/app/admin/(protected)/lancamentos/actions";

const initial: LaunchActionState = { ok: false };

// Controles do lançamento adicionado pelo painel: editar (formulário completo
// de Meus imóveis, com fotos), remover/recolocar e excluir de vez.
export function ManualLaunchControls({ id, title, published }: { id: string; title: string; published: boolean }) {
  const [toggleState, toggleAction, toggling] = useActionState(toggleManualLaunchAction, initial);
  const [deleteState, deleteAction, deleting] = useActionState(deleteManualLaunchAction, initial);
  const message = deleteState.message ?? toggleState.message;
  const messageOk = deleteState.message ? deleteState.ok : toggleState.ok;

  return (
    <div className="admin-launch-controls">
      <div className="admin-table-actions">
        <Link href={`/admin/imoveis/${id}/editar`} title="Editar lançamento e fotos" aria-label={`Editar ${title}`}>
          <FilePenLine />
        </Link>
        <form action={toggleAction} className="admin-archive-form">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="published" value={published ? "0" : "1"} />
          <button
            type="submit"
            disabled={toggling}
            title={published ? "Remover do site" : "Recolocar no site"}
            aria-label={published ? `Remover ${title} do site` : `Recolocar ${title} no site`}
            onClick={(event) => {
              if (published && !confirm(`Remover "${title}" do site?\n\nEle some da página inicial, de Lançamentos e da página do empreendimento. Você pode recolocar aqui quando quiser.`)) {
                event.preventDefault();
              }
            }}
          >
            {published ? <EyeOff /> : <Eye />}
          </button>
        </form>
        <form action={deleteAction} className="admin-archive-form">
          <input type="hidden" name="id" value={id} />
          <button
            type="submit"
            disabled={deleting}
            title="Excluir definitivamente"
            aria-label={`Excluir ${title} definitivamente`}
            onClick={(event) => {
              if (!confirm(`Excluir definitivamente "${title}"?\n\nO lançamento e todas as fotos dele serão apagados. Não dá pra desfazer.`)) {
                event.preventDefault();
              }
            }}
          >
            <Trash2 />
          </button>
        </form>
      </div>
      {message && <small className={`admin-launch-message ${messageOk ? "success" : "error"}`}>{message}</small>}
    </div>
  );
}
