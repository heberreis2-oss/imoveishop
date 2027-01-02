"use client";
import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deletePropertyAction, type PropertyActionState } from "@/app/admin/(protected)/imoveis/actions";
const initial:PropertyActionState={ok:false};
export function DeletePropertyButton({id,title,variant="list"}:{id:string;title:string;variant?:"list"|"zone"}) {
  const [state,action,pending]=useActionState(deletePropertyAction,initial);
  const confirmDelete=(event:React.FormEvent)=>{if(!confirm(`Excluir definitivamente "${title}"?\n\nO imóvel e todas as fotos dele serão apagados. Não dá pra desfazer.`))event.preventDefault();};
  if(variant==="zone")return <form action={action} className="admin-delete-zone" onSubmit={confirmDelete}><input type="hidden" name="id" value={id}/><input type="hidden" name="redirect" value="1"/><div><strong>Zona de exclusão</strong><p>Apaga o imóvel e todas as fotos dele para sempre. Não dá pra desfazer.</p>{state.message&&<small className={state.ok?"success":"error"}>{state.message}</small>}</div><button type="submit" disabled={pending}><Trash2/>{pending?"Excluindo...":"Excluir imóvel"}</button></form>;
  return <form action={action} className="admin-archive-form admin-delete-form" onSubmit={confirmDelete}><input type="hidden" name="id" value={id}/><button type="submit" disabled={pending} title="Excluir imóvel" aria-label={`Excluir ${title}`}><Trash2/>{pending?"Excluindo...":"Excluir"}</button>{state.message&&<small className={state.ok?"success":"error"}>{state.message}</small>}</form>;
}
