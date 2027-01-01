export const PHOTO_LIMIT = 30;
export const FLOOR_PLAN_LIMIT = 10;
export const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type MediaKind = "photo" | "floor_plan";

export type ValidatedProcessedImage = {
  width: number;
  height: number;
  mime: "image/webp" | "image/png";
  extension: "webp" | "png";
};

const metadataChunks = new Set(["EXIF", "XMP ", "ICCP", "eXIf", "iTXt", "tEXt", "zTXt", "iCCP"]);

function ascii(bytes: Uint8Array, offset: number, length: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function dimensionsAreSafe(width: number, height: number) {
  return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width <= 10_000 && height <= 10_000 && width * height <= 50_000_000;
}

function inspectPng(bytes: Uint8Array): ValidatedProcessedImage | null {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 45 || !signature.every((value, index) => bytes[index] === value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let hasImageData = false;
  let hasEnd = false;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);
    const end = offset + 12 + length;
    if (end > bytes.length || metadataChunks.has(type)) return null;
    if (type === "IHDR") {
      if (offset !== 8 || length !== 13) return null;
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      if (bytes[offset + 17] !== 6 && bytes[offset + 17] !== 2) return null;
    } else if (type === "IDAT") hasImageData = true;
    else if (type === "IEND") {
      if (length !== 0 || end !== bytes.length) return null;
      hasEnd = true;
      break;
    }
    offset = end;
  }
  return hasImageData && hasEnd && dimensionsAreSafe(width, height)
    ? { width, height, mime: "image/png", extension: "png" }
    : null;
}

function inspectWebp(bytes: Uint8Array): ValidatedProcessedImage | null {
  if (bytes.length < 25 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) + 8 !== bytes.length) return null;
  let offset = 12;
  let width = 0;
  let height = 0;
  let hasImage = false;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const length = view.getUint32(offset + 4, true);
    const payload = offset + 8;
    const end = payload + length;
    if (end > bytes.length || metadataChunks.has(type) || type === "ANIM" || type === "ANMF") return null;
    if (type === "VP8X" && length >= 10) {
      if (bytes[payload] & 0b0011_1100) return null;
      width = 1 + bytes[payload + 4] + (bytes[payload + 5] << 8) + (bytes[payload + 6] << 16);
      height = 1 + bytes[payload + 7] + (bytes[payload + 8] << 8) + (bytes[payload + 9] << 16);
    } else if (type === "VP8 " && length >= 10) {
      if (bytes[payload + 3] !== 0x9d || bytes[payload + 4] !== 0x01 || bytes[payload + 5] !== 0x2a) return null;
      width = view.getUint16(payload + 6, true) & 0x3fff;
      height = view.getUint16(payload + 8, true) & 0x3fff;
      hasImage = true;
    } else if (type === "VP8L" && length >= 5) {
      if (bytes[payload] !== 0x2f) return null;
      const packed = view.getUint32(payload + 1, true);
      width = (packed & 0x3fff) + 1;
      height = ((packed >>> 14) & 0x3fff) + 1;
      hasImage = true;
    }
    offset = end + (length % 2);
  }
  return hasImage && dimensionsAreSafe(width, height)
    ? { width, height, mime: "image/webp", extension: "webp" }
    : null;
}

export function inspectProcessedImage(bytes: Uint8Array, kind: MediaKind) {
  return kind === "photo" ? inspectWebp(bytes) : inspectPng(bytes);
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function mediaLimit(kind: MediaKind) {
  return kind === "photo" ? PHOTO_LIMIT : FLOOR_PLAN_LIMIT;
}

export function safeOriginalName(value: string) {
  return value.normalize("NFKC").replace(/[^\p{L}\p{N}._ -]/gu, "").slice(0, 120) || "imagem";
}

export function normalizeExternalMediaUrl(raw: string, type: "video" | "virtual_tour") {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (type === "video") {
      if (host === "youtu.be") {
        const id = url.pathname.slice(1).split("/")[0];
        return /^[\w-]{6,}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
      }
      if (host === "youtube.com" || host === "m.youtube.com") {
        const id = url.searchParams.get("v");
        return id && /^[\w-]{6,}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
      }
      return null;
    }
    const allowedTourHosts = (process.env.VIRTUAL_TOUR_ALLOWED_HOSTS ?? "my.matterport.com").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
    return allowedTourHosts.some(allowed => host === allowed || host.endsWith(`.${allowed}`)) ? url.toString() : null;
  } catch { return null; }
}

export function youtubeEmbedUrl(raw: string) {
  const normalized = normalizeExternalMediaUrl(raw, "video");
  if (!normalized) return null;
  return `https://www.youtube-nocookie.com/embed/${new URL(normalized).searchParams.get("v")}`;
}
