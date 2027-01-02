"use client";

import { useActionState } from "react";
import { Eye, EyeOff, FilePenLine, RotateCcw } from "lucide-react";
import {
  resetLaunchAction,
  saveLaunchAction,
  toggleLaunchHiddenAction,
  type LaunchActionState,
} from "@/app/admin/(protected)/lancamentos/actions";

const initial: LaunchActionState = { ok: false };

export type LaunchControlsProps = {
  slug: string;
  title: string;
  builder: string;
  description: string;
  price: number;
  hidden: boolean;
  edited: boolean;
};

export function LaunchOverrideControls({ slug, title, builder, description, price, hidden, edited }: LaunchControlsProps) {
  const [saveState, saveAction, saving] = useActionState(saveLaunchAction, initial);
  const [toggleState, toggleAction, toggling] = useActionState(toggleLaunchHiddenAction, initial);
  const [resetState, resetAction, resetting] = useActionState(resetLaunchAction, initial);
  const message = saveState.message ?? toggleState.message ?? resetState.message;
  const messageOk = saveState.message ? saveState.ok : toggleState.message ? toggleState.ok : resetState.ok;

  return (
    <div className="admin-launch-controls">
      <div className="admin-table-actions">
        <form action={toggleAction} className="admin-archive-form">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="hidden" value={hidden ? "0" : "1"} />
          <button
            type="submit"
            disabled={toggling}
            title={hidden ? "Recolocar no site" : "Remover do site"}
            aria-label={hidden ? `Recolocar ${title} no site` : `Remover ${title} do site`}
            onClick={(event) => {
              if (!hidden && !confirm(`Remover "${title}" do site?\n\nEle some da página inicial, de Lançamentos e da página do empreendimento. Você pode recolocar aqui quando quiser.`)) {
                event.preventDefault();
              }
            }}
          >
            {hidden ? <Eye /> : <EyeOff />}
          </button>
        </form>
        {(edited || hidden) && (
          <form action={resetAction} className="admin-archive-form">
            <input type="hidden" name="slug" value={slug} />
            <button type="submit" disabled={resetting} title="Voltar ao cadastro original" aria-label={`Restaurar ${title} ao cadastro original`}>
              <RotateCcw />
            </button>
          </form>
        )}
      </div>
      <details className="admin-launch-edit">
        <summary><FilePenLine /> Editar</summary>
        <form action={saveAction} className="admin-launch-form">
          <input type="hidden" name="slug" value={slug} />
          <label>Nome
            <input name="title" defaultValue={title} required maxLength={200} />
          </label>
          <label>Construtora
            <input name="builder" defaultValue={builder} required maxLength={100} />
          </label>
          <label>Preço “a partir de” (R$)
            <input name="price" defaultValue={String(price)} required inputMode="decimal" placeholder="Ex.: 385.000" />
          </label>
          <label>Descrição
            <textarea name="description" defaultValue={description} required rows={6} maxLength={4000} />
          </label>
          <button type="submit" className="admin-primary-button" disabled={saving}>
            {saving ? "Salvando..." : "Salvar alterações"}
          </button>
          <small>Salvar com os valores originais desfaz a edição daquele campo. Preço alterado aqui vale até você mudar de novo.</small>
        </form>
      </details>
      {message && <small className={messageOk ? "admin-launch-message success" : "admin-launch-message error"}>{message}</small>}
    </div>
  );
}
