"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CloudUpload, LoaderCircle, RefreshCw, Trash2, Video } from "lucide-react";

type Slot = { position: number; object_key: string | null; original_name: string | null; file_size: number | null; is_enabled: boolean; updated_at: string };
const emptySlots = [1, 2, 3].map((position) => ({ position, object_key: null, original_name: null, file_size: null, is_enabled: false, updated_at: "" }));
const formatSize = (size: number | null) => size ? `${(size / 1024 / 1024).toFixed(1)} MB` : "Sem arquivo";

export function HomeVideoManager() {
  const [slots, setSlots] = useState<Slot[]>(emptySlots);
  const [progress, setProgress] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  async function load() {
    const response = await fetch("/api/admin/home-videos", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) { setMessage(body.error ?? "Não foi possível carregar os vídeos."); return; }
    setSlots(emptySlots.map((fallback) => body.find((slot: Slot) => slot.position === fallback.position) ?? fallback));
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/home-videos", { cache: "no-store", signal: controller.signal })
      .then(async (response) => ({ ok: response.ok, body: await response.json() }))
      .then(({ ok, body }) => {
        if (!ok) setMessage(body.error ?? "Não foi possível carregar os vídeos.");
        else setSlots(emptySlots.map((fallback) => body.find((slot: Slot) => slot.position === fallback.position) ?? fallback));
      })
      .catch((error) => { if (error instanceof Error && error.name !== "AbortError") setMessage("Não foi possível carregar os vídeos."); });
    return () => controller.abort();
  }, []);

  async function upload(position: number, file?: File) {
    if (!file) return;
    setMessage("");
    if (file.type !== "video/mp4" && !file.name.toLowerCase().endsWith(".mp4")) { setMessage("Envie um arquivo MP4."); return; }
    if (file.size > 20 * 1024 * 1024) { setMessage("O vídeo deve ter no máximo 20 MB."); return; }
    setBusy(position); setProgress((value) => ({ ...value, [position]: 0 }));
    try {
      const prepared = await fetch("/api/admin/home-videos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "prepare", position, fileName: file.name, fileSize: file.size }) });
      const uploadData = await prepared.json();
      if (!prepared.ok) throw new Error(uploadData.error);
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest(); xhr.open("PUT", uploadData.url); xhr.setRequestHeader("Content-Type", "video/mp4");
        xhr.upload.onprogress = (event) => event.lengthComputable && setProgress((value) => ({ ...value, [position]: Math.round(event.loaded / event.total * 100) }));
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Falha no envio para o R2.")); xhr.onerror = () => reject(new Error("Falha de rede durante o upload.")); xhr.send(file);
      });
      const finalized = await fetch("/api/admin/home-videos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "finalize", position, objectKey: uploadData.objectKey, fileName: file.name }) });
      const result = await finalized.json(); if (!finalized.ok) throw new Error(result.error);
      setMessage(`Vídeo ${String(position).padStart(2, "0")} salvo com sucesso.`); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível enviar o vídeo."); }
    finally { setBusy(null); setProgress((value) => ({ ...value, [position]: 0 })); }
  }

  async function toggle(slot: Slot) {
    setBusy(slot.position); const response = await fetch("/api/admin/home-videos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ position: slot.position, isEnabled: !slot.is_enabled }) });
    const body = await response.json(); setMessage(response.ok ? `Vídeo ${slot.is_enabled ? "desativado" : "ativado"}.` : body.error); await load(); setBusy(null);
  }
  async function remove(position: number) {
    if (!window.confirm("Excluir definitivamente este vídeo do Cloudflare R2?")) return;
    setBusy(position); const response = await fetch(`/api/admin/home-videos?position=${position}`, { method: "DELETE" }); const body = await response.json();
    setMessage(response.ok ? "Vídeo excluído." : body.error); await load(); setBusy(null);
  }

  return <section className="home-video-manager" aria-label="Gerenciamento dos vídeos da página inicial">
    {message && <p className="admin-form-success" role="status">{message}</p>}
    <div className="home-video-slots">{slots.map((slot) => <article className="home-video-slot" key={slot.position}>
      <header><div><Video /><span>Vídeo {String(slot.position).padStart(2, "0")}</span></div><strong className={slot.is_enabled ? "is-active" : ""}>{slot.is_enabled ? "Ativo" : "Inativo"}</strong></header>
      <div className="home-video-preview">{slot.object_key ? <video src={`/api/admin/home-videos/stream?position=${slot.position}`} controls muted playsInline preload="metadata" /> : <div><Video /><span>Nenhum vídeo enviado</span></div>}</div>
      <div className="home-video-file"><strong>{slot.original_name ?? "Arquivo MP4"}</strong><span>{formatSize(slot.file_size)}</span></div>
      {busy === slot.position && progress[slot.position] > 0 ? <div className="home-video-progress"><progress value={progress[slot.position]} max="100"/><span>{progress[slot.position]}%</span></div> : null}
      <div className="home-video-actions">
        <input ref={(element) => { inputs.current[slot.position] = element; }} type="file" accept="video/mp4,.mp4" hidden onChange={(event) => void upload(slot.position, event.target.files?.[0])} />
        <button type="button" onClick={() => inputs.current[slot.position]?.click()} disabled={busy !== null}>{slot.object_key ? <RefreshCw /> : <CloudUpload />}{slot.object_key ? "Substituir" : "Selecionar MP4"}</button>
        <button type="button" onClick={() => void toggle(slot)} disabled={!slot.object_key || busy !== null}><Check />{slot.is_enabled ? "Desativar" : "Ativar"}</button>
        <button type="button" className="danger" onClick={() => void remove(slot.position)} disabled={!slot.object_key || busy !== null}><Trash2 />Excluir</button>
      </div>
      <button className="home-video-dropzone" type="button" disabled={busy !== null} onClick={() => inputs.current[slot.position]?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void upload(slot.position, event.dataTransfer.files[0]); }}>
        {busy === slot.position ? <LoaderCircle className="is-spinning" /> : <CloudUpload />}<span>Arraste um MP4 aqui ou clique para enviar</span><small>Máximo sugerido: 20 MB</small>
      </button>
    </article>)}</div>
  </section>;
}
