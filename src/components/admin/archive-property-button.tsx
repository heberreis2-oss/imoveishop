"use client";
import { useActionState } from "react";
import { Archive } from "lucide-react";
import { archivePropertyAction, type PropertyActionState } from "@/app/admin/(protected)/imoveis/actions";
const initial:PropertyActionState={ok:false};
export function ArchivePropertyButton({id}:{id:string}) { const [state,action,pending]=useActionState(archivePropertyAction,initial); return <form action={action} className="admin-archive-form" onSubmit={(event)=>{if(!confirm("Arquivar este imóvel? Ele deixará de aparecer no catálogo público."))event.preventDefault();}}><input type="hidden" name="id" value={id}/><button disabled={pending} title="Arquivar imóvel"><Archive/>{pending?"Arquivando...":"Arquivar"}</button>{state.message&&<small className={state.ok?"success":"error"}>{state.message}</small>}</form> }
