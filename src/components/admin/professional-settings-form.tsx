"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { Camera, Save, Trash2 } from "lucide-react";
import { processImageForUpload } from "@/lib/client-image-processing";
import type { ProfessionalProfile } from "@/lib/professional-profile";

export function ProfessionalSettingsForm({ initialProfile }: { initialProfile: ProfessionalProfile }) {
  const [profile, setProfile] = useState(initialProfile);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(["name", "title", "creci", "whatsapp", "email", "region"].map(key => [key, form.get(key)]));
    try {
      const response = await fetch("/api/admin/settings/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, photoPath: profile.photoPath }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setProfile(data); setMessage("Configurações salvas e publicadas no site.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao salvar."); }
    finally { setBusy(false); }
  }
  async function upload(file?: File) {
    if (!file) return; setBusy(true); setMessage("Processando a foto...");
    try {
      const processed = await processImageForUpload(file, "photo");
      const response = await fetch("/api/admin/settings/profile", { method: "POST", headers: { "Content-Type": processed.type }, body: processed });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setProfile(data); setMessage("Foto atualizada no site.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao enviar a foto."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function removePhoto() {
    setBusy(true); setMessage("");
    try { const response = await fetch("/api/admin/settings/profile", { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setProfile(data); setMessage("Foto removida; o marcador HR voltou a ser exibido."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao remover a foto."); }
    finally { setBusy(false); }
  }
  return <form className="admin-form-card admin-profile-settings" onSubmit={save}>
    <header><p className="eyebrow">Identidade profissional</p><h2>Perfil e atendimento</h2><p>Essas informações aparecem na ficha dos imóveis e nos canais de contato.</p></header>
    <div className="admin-profile-photo">
      <div className="admin-profile-photo-preview">{profile.photoUrl ? <Image src={profile.photoUrl} alt={`Foto de perfil de ${profile.name}`} fill sizes="112px" unoptimized /> : <span>HR</span>}</div>
      <div><strong>Foto do perfil</strong><p>Envie JPEG, PNG ou WebP. A imagem será otimizada e terá os metadados removidos.</p><input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={event => upload(event.target.files?.[0])}/><button type="button" onClick={() => input.current?.click()} disabled={busy}><Camera/> {profile.photoUrl ? "Trocar foto" : "Adicionar foto"}</button>{profile.photoUrl && <button className="secondary" type="button" onClick={removePhoto} disabled={busy}><Trash2/> Remover</button>}</div>
    </div>
    <div className="admin-form-grid">
      <label>Nome profissional<input name="name" defaultValue={profile.name} required maxLength={100}/></label>
      <label>Função<input name="title" defaultValue={profile.title} required maxLength={100}/></label>
      <label>CRECI<input name="creci" defaultValue={profile.creci} required maxLength={50}/></label>
      <label>WhatsApp<input name="whatsapp" defaultValue={profile.whatsapp} inputMode="tel" required maxLength={20}/></label>
      <label>E-mail<input name="email" defaultValue={profile.email} type="email" required maxLength={254}/></label>
      <label>Região de atendimento<input name="region" defaultValue={profile.region} required maxLength={100}/></label>
    </div>
    <div className="admin-profile-save"><button type="submit" disabled={busy}><Save/> {busy ? "Salvando..." : "Salvar configurações"}</button>{message && <p role="status">{message}</p>}</div>
  </form>;
}
