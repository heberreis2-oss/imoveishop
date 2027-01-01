import { MAX_SOURCE_BYTES, type MediaKind } from "./media-validation.ts";

const SOURCE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function canvasBlob(canvas: HTMLCanvasElement, type: "image/webp" | "image/png", quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("O navegador não conseguiu processar a imagem.")),
      type,
      quality,
    );
  });
}

const WEBP_METADATA_CHUNKS = new Set(["ICCP", "EXIF", "XMP "]);

function webpAscii(bytes: Uint8Array, offset: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

export async function stripCanvasWebpMetadata(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length < 30 || webpAscii(bytes, 0) !== "RIFF" || webpAscii(bytes, 8) !== "WEBP")
    throw new Error("O navegador gerou um WebP inválido.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) + 8 !== bytes.length)
    throw new Error("O navegador gerou um contêiner WebP inconsistente.");
  const chunks: Uint8Array[] = [];
  let offset = 12;
  let hasImage = false;
  while (offset + 8 <= bytes.length) {
    const type = webpAscii(bytes, offset);
    const length = view.getUint32(offset + 4, true);
    const paddedLength = length + (length % 2);
    const end = offset + 8 + paddedLength;
    if (end > bytes.length) throw new Error("O navegador gerou chunks WebP inválidos.");
    if (type === "ANIM" || type === "ANMF")
      throw new Error("Imagens animadas não são permitidas.");
    if (!WEBP_METADATA_CHUNKS.has(type)) {
      const chunk = bytes.slice(offset, end);
      if (type === "VP8X") {
        if (length !== 10) throw new Error("O navegador gerou um cabeçalho WebP inválido.");
        chunk[8] &= 0b1101_0011; // remove ICC, EXIF e XMP; preserva alpha e demais bits estruturais
      }
      if (type === "VP8 " || type === "VP8L") hasImage = true;
      chunks.push(chunk);
    }
    offset = end;
  }
  if (offset !== bytes.length || !hasImage)
    throw new Error("O navegador gerou um WebP incompleto.");
  const total = 12 + chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const output = new Uint8Array(total);
  output.set([82, 73, 70, 70], 0);
  new DataView(output.buffer).setUint32(4, total - 8, true);
  output.set([87, 69, 66, 80], 8);
  let target = 12;
  for (const chunk of chunks) {
    output.set(chunk, target);
    target += chunk.length;
  }
  return new Blob([output], { type: "image/webp" });
}

export async function processImageForUpload(file: File, kind: MediaKind) {
  if (!SOURCE_TYPES.has(file.type)) throw new Error("Use JPEG, PNG ou WebP.");
  if (!file.size || file.size > MAX_SOURCE_BYTES) throw new Error("O arquivo deve ter até 12 MB.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 50_000_000)
      throw new Error("A imagem possui dimensões inválidas ou excessivas.");
    const maxDimension = kind === "photo" ? 1920 : 3000;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: kind === "floor_plan" });
    if (!context) throw new Error("O navegador não oferece processamento seguro de imagens.");
    if (kind === "photo") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    const type = kind === "photo" ? "image/webp" : "image/png";
    const encoded = await canvasBlob(canvas, type, kind === "photo" ? 0.84 : undefined);
    const blob = kind === "photo" ? await stripCanvasWebpMetadata(encoded) : encoded;
    if (blob.type !== type) throw new Error("Este navegador não suporta o formato seguro exigido.");
    return new File([blob], file.name, { type, lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}
