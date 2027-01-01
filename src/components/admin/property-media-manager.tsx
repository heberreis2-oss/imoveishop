"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { processImageForUpload } from "@/lib/client-image-processing";

type Media = {
  id: string;
  kind: "photo" | "floor_plan";
  original_name: string | null;
  file_size: number | null;
  width: number | null;
  height: number | null;
  sort_order: number;
  is_cover: boolean;
  is_public: boolean;
  preview_url: string;
};
type External = {
  id: string;
  external_url: string;
  title: string | null;
  content_type: "video" | "virtual_tour";
};
type UploadItem = {
  key: string;
  file: File;
  kind: Media["kind"];
  replaceId?: string;
  progress: number;
  status: "waiting" | "uploading" | "error";
  error?: string;
};

export type PropertyMediaSummary = {
  photos: number;
  plans: number;
  publicPhotos: number;
  publicPlans: number;
  hasCover: boolean;
  videos: number;
};

export function PropertyMediaManager({
  propertyId,
  initialMedia = [],
  initialVideos = [],
  onSummaryChange,
}: {
  propertyId: string;
  initialMedia?: Media[];
  initialVideos?: External[];
  onSummaryChange?: (summary: PropertyMediaSummary) => void;
}) {
  const [media, setMedia] = useState(initialMedia);
  const [external, setExternal] = useState(initialVideos);
  const [queue, setQueue] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [draggingMedia, setDraggingMedia] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<Media | null>(null);
  const [message, setMessage] = useState("");
  const [externalType, setExternalType] = useState<"video" | "virtual_tour">("video");
  const [externalTitle, setExternalTitle] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const planInput = useRef<HTMLInputElement>(null);
  const endpoint = `/api/admin/properties/${propertyId}/media`;

  useEffect(() => {
    onSummaryChange?.({
      photos: media.filter((item) => item.kind === "photo").length,
      plans: media.filter((item) => item.kind === "floor_plan").length,
      publicPhotos: media.filter((item) => item.kind === "photo" && item.is_public).length,
      publicPlans: media.filter((item) => item.kind === "floor_plan" && item.is_public).length,
      hasCover: media.some((item) => item.kind === "photo" && item.is_cover),
      videos: external.length,
    });
  }, [external, media, onSummaryChange]);

  useEffect(() => {
    if (!lightbox) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [lightbox]);

  function addFiles(files: FileList | File[], kind: Media["kind"]) {
    const available =
      (kind === "photo" ? 30 : 10) -
      media.filter((x) => x.kind === kind).length -
      queue.filter((x) => x.kind === kind && x.status !== "error").length;
    const selected = Array.from(files).slice(0, Math.max(0, available));
    if (selected.length < files.length)
      setMessage(
        `Somente ${Math.max(0, available)} arquivo(s) cabem no limite desta seção.`,
      );
    const items = selected.map((file) => ({
      key: crypto.randomUUID(),
      file,
      kind,
      progress: 0,
      status: "waiting" as const,
    }));
    setQueue((q) => [...q, ...items]);
    items.forEach(upload);
  }
  async function upload(item: UploadItem) {
    setQueue((q) =>
      q.map((x) =>
        x.key === item.key
          ? { ...x, status: "uploading", progress: 0, error: undefined }
          : x,
      ),
    );
    let processedFile: File;
    try {
      processedFile = await processImageForUpload(item.file, item.kind);
    } catch (error) {
      setQueue((q) => q.map((x) => x.key === item.key ? {
        ...x,
        status: "error",
        error: error instanceof Error ? error.message : "Falha ao processar a imagem.",
      } : x));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.setRequestHeader(
      "Content-Type",
      processedFile.type,
    );
    xhr.setRequestHeader("X-Media-Kind", item.kind);
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(item.file.name));
    if (item.replaceId)
      xhr.setRequestHeader("X-Replace-Media-Id", item.replaceId);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        setQueue((q) =>
          q.map((x) =>
            x.key === item.key
              ? { ...x, progress: Math.round((e.loaded / e.total) * 100) }
              : x,
          ),
        );
    };
    xhr.onload = () => {
      let data: (Media & { warning?: string; error?: string }) | { error: string };
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {
        data = { error: "O servidor retornou uma resposta inválida." };
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        const uploaded = data as Media & { warning?: string };
        setMedia((m) =>
          item.replaceId
            ? m.map((x) => (x.id === item.replaceId ? uploaded : x))
            : [...m, uploaded],
        );
        setQueue((q) => q.filter((x) => x.key !== item.key));
        if (uploaded.warning) setMessage(uploaded.warning);
      } else
        setQueue((q) =>
          q.map((x) =>
            x.key === item.key
              ? {
                  ...x,
                  status: "error",
                  error: data.error || "Falha no upload.",
                }
              : x,
          ),
        );
    };
    xhr.onerror = () =>
      setQueue((q) =>
        q.map((x) =>
          x.key === item.key
            ? { ...x, status: "error", error: "Falha de conexão." }
            : x,
        ),
      );
    xhr.send(processedFile);
  }
  async function operation(body: unknown) {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }
  async function setCover(id: string) {
    try {
      await operation({ action: "cover", mediaId: id });
      setMedia((items) => {
        const photos = items.filter(item => item.kind === "photo").sort((a,b) => Number(b.id === id) - Number(a.id === id)).map((item,index) => ({ ...item, is_cover: item.id === id, sort_order:index }));
        return [...items.filter(item => item.kind !== "photo"), ...photos];
      });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Falha ao alterar capa.");
    }
  }
  async function toggleVisibility(item: Media) {
    try {
      const data = await operation({ action: "visibility", mediaId: item.id, isPublic: !item.is_public });
      setMedia(items => items.map(mediaItem => mediaItem.id === item.id ? { ...mediaItem, is_public: data.is_public } : mediaItem));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao alterar visibilidade.");
    }
  }
  async function move(kind: Media["kind"], index: number, direction: -1 | 1) {
    const group = media.filter((x) => x.kind === kind);
    const next = index + direction;
    if (next < 0 || next >= group.length) return;
    [group[index], group[next]] = [group[next], group[index]];
    try {
      await operation({
        action: "reorder",
        orderedIds: group.map((x) => x.id),
      });
      const other = media.filter((x) => x.kind !== kind);
      setMedia(
        [...other, ...group.map((x, i) => ({ ...x, sort_order: i }))].sort(
          (a, b) => a.kind.localeCompare(b.kind) || a.sort_order - b.sort_order,
        ),
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Falha ao ordenar.");
    }
  }
  async function dropMedia(kind: Media["kind"], targetId: string) {
    if (!draggingMedia || draggingMedia === targetId) return;
    const group = media.filter(item => item.kind === kind).sort((a,b) => a.sort_order - b.sort_order);
    const sourceIndex = group.findIndex(item => item.id === draggingMedia);
    const targetIndex = group.findIndex(item => item.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [source] = group.splice(sourceIndex, 1);
    group.splice(targetIndex, 0, source);
    setDraggingMedia(null);
    try {
      await operation({ action:"reorder", orderedIds:group.map(item => item.id) });
      setMedia(items => [...items.filter(item => item.kind !== kind), ...group.map((item,index) => ({ ...item, sort_order:index }))]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao ordenar.");
    }
  }
  async function remove(item: Media) {
    if (!confirm(`Excluir ${item.original_name || "esta imagem"}?`)) return;
    const response = await fetch(`${endpoint}?mediaId=${item.id}`, {
      method: "DELETE",
    });
    const data = await response.json();
    if (response.ok)
      setMedia((m) =>
        m
          .filter((x) => x.id !== item.id)
          .map((x, i) =>
            item.is_cover && x.kind === "photo" && i === 0
              ? { ...x, is_cover: true }
              : x,
          ),
      );
    else setMessage(data.error);
  }
  function replace(item: Media, file?: File) {
    if (!file) return;
    const queued: UploadItem = {
      key: crypto.randomUUID(),
      file,
      kind: item.kind,
      replaceId: item.id,
      progress: 0,
      status: "waiting",
    };
    setQueue((q) => [...q, queued]);
    upload(queued);
  }
  async function addExternal() {
    try {
      const data = await operation({
        action: "external",
        title: externalTitle,
        url: externalUrl,
        contentType: externalType,
      });
      setExternal((x) => [...x, data]);
      setExternalTitle("");
      setExternalUrl("");
      setMessage("Link adicionado.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Falha ao adicionar link.");
    }
  }
  async function removeExternal(id: string) {
    const response = await fetch(`${endpoint}?videoId=${id}`, {
      method: "DELETE",
    });
    const data = await response.json().catch(() => null) as { error?: string } | null;
    if (response.ok) {
      setExternal((x) => x.filter((v) => v.id !== id));
      setMessage("Link excluído.");
    } else {
      setMessage(data?.error || "Não foi possível excluir o link.");
    }
  }
  const section = (
    kind: Media["kind"],
    title: string,
    description: string,
    input: RefObject<HTMLInputElement | null>,
  ) => {
    const items = media
      .filter((x) => x.kind === kind)
      .sort((a, b) => a.sort_order - b.sort_order);
    return (
      <section className="media-manager-section">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <div
          className={`media-dropzone ${dragging ? "is-dragging" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files, kind);
          }}
        >
          <Upload />
          <strong>Arraste imagens aqui</strong>
          <span>ou selecione JPEG, PNG e WebP</span>
          <button type="button" onClick={() => input.current?.click()}>
            <ImagePlus />
            Selecionar imagens
          </button>
          <input
            ref={input}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => e.target.files && addFiles(e.target.files, kind)}
          />
        </div>
        <div className="media-card-grid">
          {items.map((item, index) => (
            <article className="media-card" key={item.id} draggable onDragStart={() => setDraggingMedia(item.id)} onDragEnd={() => setDraggingMedia(null)} onDragOver={event => event.preventDefault()} onDrop={() => dropMedia(kind,item.id)}>
              <button
                type="button"
                className="media-thumb"
                onClick={() => setLightbox(item)}
              >
                <Image
                  src={item.preview_url}
                  alt={item.original_name || title}
                  fill
                  sizes="(max-width: 700px) 50vw, 220px"
                />
                {item.is_cover && (
                  <span>
                    <Star />
                    Capa
                  </span>
                )}
              </button>
              <div className="media-card-details">
                <div className="media-card-heading">
                  <strong>
                    {kind === "photo" ? "Foto" : "Planta"} {String(index + 1).padStart(2, "0")}
                  </strong>
                  <span
                    className={`media-publication-status ${item.is_public ? "is-public" : "is-private"}`}
                    title={item.is_public ? "Autorizada para aparecer quando o imóvel estiver publicado" : "Esta imagem não aparece no site"}
                  >
                    {item.is_public ? <Eye /> : <EyeOff />}
                    {item.is_public ? "Autorizada no site" : "Não publicada"}
                  </span>
                </div>
                <small className="media-original-name" title={item.original_name || "Imagem otimizada"}>
                  {item.original_name || "Imagem otimizada"}
                </small>
                <small>
                  {item.width} × {item.height} ·{" "}
                  {item.file_size
                    ? `${Math.round(item.file_size / 1024)} KB`
                    : "—"}
                </small>
              </div>
              <div className="media-card-actions">
                {kind === "photo" && !item.is_cover && (
                  <button
                    type="button"
                    onClick={() => setCover(item.id)}
                    title="Definir como capa"
                    aria-label={`Definir Foto ${String(index + 1).padStart(2, "0")} como capa`}
                    data-tooltip="Definir como capa"
                  >
                    <Star />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => move(kind, index, -1)}
                  disabled={index === 0}
                  title="Mover para cima"
                  aria-label="Mover imagem para cima"
                  data-tooltip="Mover para cima"
                >
                  <ArrowUp />
                </button>
                <button
                  type="button"
                  onClick={() => move(kind, index, 1)}
                  disabled={index === items.length - 1}
                  title="Mover para baixo"
                  aria-label="Mover imagem para baixo"
                  data-tooltip="Mover para baixo"
                >
                  <ArrowDown />
                </button>
                <label
                  title="Substituir imagem"
                  aria-label="Substituir imagem"
                  data-tooltip="Substituir imagem"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.currentTarget.querySelector("input")?.click();
                    }
                  }}
                >
                  <RefreshCw />
                  <input
                    hidden
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      replace(item, event.target.files?.[0]);
                      event.currentTarget.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => toggleVisibility(item)}
                  title={item.is_public ? "Ocultar no site" : "Autorizar no site"}
                  aria-label={item.is_public ? "Ocultar imagem no site" : "Autorizar imagem no site"}
                  data-tooltip={item.is_public ? "Ocultar no site" : "Autorizar no site"}
                >
                  {item.is_public ? <Eye /> : <EyeOff />}
                </button>
                <button
                  type="button"
                  onClick={() => setLightbox(item)}
                  title="Ampliar"
                  aria-label="Ampliar imagem"
                  data-tooltip="Ampliar imagem"
                >
                  <Eye />
                </button>
                <button
                  type="button"
                  onClick={() => remove(item)}
                  title="Excluir"
                  aria-label="Excluir imagem"
                  data-tooltip="Excluir imagem"
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          ))}
        </div>
        {queue
          .filter((x) => x.kind === kind)
          .map((item) => (
            <div className="media-upload-progress" key={item.key}>
              <span>{item.file.name}</span>
              <progress value={item.progress} max="100" />
              <small>
                {item.status === "error" ? item.error : `${item.progress}%`}
              </small>
              {item.status === "error" && (
                <button type="button" onClick={() => upload(item)}>
                  <RefreshCw />
                  Tentar novamente
                </button>
              )}
            </div>
          ))}
      </section>
    );
  };
  return (
    <div className="property-media-manager">
      {message && (
        <p className="admin-inline-note" role="status">
          {message}
        </p>
      )}
      {section(
        "photo",
        "Fotografias",
        "Até 30 fotografias. A primeira enviada se torna capa automaticamente.",
        photoInput,
      )}
      {section(
        "floor_plan",
        "Plantas",
        "Até 10 imagens, separadas da galeria de fotografias.",
        planInput,
      )}
      <section className="media-manager-section">
        <div>
          <h3>Vídeos e tours virtuais</h3>
          <p>
            Somente links HTTPS de provedores autorizados; arquivos de vídeo não
            são armazenados.
          </p>
        </div>
        <div className="external-media-form">
          <label>
            Tipo
            <select value={externalType} onChange={event => setExternalType(event.target.value as "video" | "virtual_tour")}>
              <option value="video">Vídeo do YouTube</option>
              <option value="virtual_tour">Tour virtual</option>
            </select>
          </label>
          <label>
            Título opcional
            <input value={externalTitle} onChange={event => setExternalTitle(event.target.value)} maxLength={120} />
          </label>
          <label className="span-2">
            URL
            <input value={externalUrl} onChange={event => setExternalUrl(event.target.value)} type="url" required placeholder="https://..." />
          </label>
          <button type="button" onClick={addExternal} disabled={!externalUrl.trim()}>Adicionar link</button>
        </div>
        <ul className="external-media-list">
          {external.map((item) => (
            <li key={item.id}>
              <div>
                <strong>
                  {item.title ||
                    (item.content_type === "video" ? "Vídeo" : "Tour virtual")}
                </strong>
                <a href={item.external_url} target="_blank" rel="noreferrer">
                  {item.external_url}
                </a>
              </div>
              <button
                type="button"
                onClick={() => removeExternal(item.id)}
                aria-label="Excluir link"
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
      </section>
      {lightbox && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Imagem ampliada"
        >
          <button
            className="lightbox-close"
            onClick={() => setLightbox(null)}
            aria-label="Fechar"
          >
            <X />
          </button>
          <Image
            src={lightbox.preview_url}
            alt={lightbox.original_name || "Imagem ampliada"}
            fill
            sizes="100vw"
          />
        </div>
      )}
    </div>
  );
}
