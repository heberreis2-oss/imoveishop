import assert from "node:assert/strict";
import test from "node:test";
import { inspectProcessedImage, mediaLimit, normalizeExternalMediaUrl, safeOriginalName, youtubeEmbedUrl } from "../src/lib/media-validation.ts";
import { stripCanvasWebpMetadata } from "../src/lib/client-image-processing.ts";

function pngFixture(metadataChunk?: string) {
  const chunks = [
    { type: "IHDR", data: Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]) },
    ...(metadataChunk ? [{ type: metadataChunk, data: new Uint8Array() }] : []),
    { type: "IDAT", data: Uint8Array.from([1]) },
    { type: "IEND", data: new Uint8Array() },
  ];
  const size = 8 + chunks.reduce((total, chunk) => total + 12 + chunk.data.length, 0);
  const output = new Uint8Array(size);
  output.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(output.buffer);
  let offset = 8;
  for (const chunk of chunks) {
    view.setUint32(offset, chunk.data.length);
    output.set([...chunk.type].map(character => character.charCodeAt(0)), offset + 4);
    output.set(chunk.data, offset + 8);
    offset += 12 + chunk.data.length;
  }
  return output;
}

function webpFixture(metadata = false) {
  const chunks = [
    { type: "VP8L", data: Uint8Array.from([0x2f, 0, 0, 0, 0]) },
    ...(metadata ? [{ type: "EXIF", data: Uint8Array.from([1, 2]) }] : []),
  ];
  const length = 12 + chunks.reduce((total, chunk) => total + 8 + chunk.data.length + (chunk.data.length % 2), 0);
  const output = new Uint8Array(length);
  const view = new DataView(output.buffer);
  output.set([82, 73, 70, 70]);
  view.setUint32(4, length - 8, true);
  output.set([87, 69, 66, 80], 8);
  let offset = 12;
  for (const chunk of chunks) {
    output.set([...chunk.type].map(character => character.charCodeAt(0)), offset);
    view.setUint32(offset + 4, chunk.data.length, true);
    output.set(chunk.data, offset + 8);
    offset += 8 + chunk.data.length + (chunk.data.length % 2);
  }
  return output;
}

function extendedWebpFixture() {
  const chunks = [
    { type: "VP8X", data: Uint8Array.from([0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
    { type: "ICCP", data: Uint8Array.from([1, 2, 3, 4]) },
    { type: "VP8L", data: Uint8Array.from([0x2f, 0, 0, 0, 0]) },
  ];
  const length = 12 + chunks.reduce((total, chunk) => total + 8 + chunk.data.length + (chunk.data.length % 2), 0);
  const output = new Uint8Array(length);
  const view = new DataView(output.buffer);
  output.set([82, 73, 70, 70]);
  view.setUint32(4, length - 8, true);
  output.set([87, 69, 66, 80], 8);
  let offset = 12;
  for (const chunk of chunks) {
    output.set([...chunk.type].map(character => character.charCodeAt(0)), offset);
    view.setUint32(offset + 4, chunk.data.length, true);
    output.set(chunk.data, offset + 8);
    offset += 8 + chunk.data.length + (chunk.data.length % 2);
  }
  return output;
}

test("aplica limites separados para fotografias e plantas", () => {
  assert.equal(mediaLimit("photo"), 30);
  assert.equal(mediaLimit("floor_plan"), 10);
});

test("normaliza URLs seguras do YouTube", () => {
  assert.equal(normalizeExternalMediaUrl("https://youtu.be/dQw4w9WgXcQ", "video"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(normalizeExternalMediaUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ", "video"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(normalizeExternalMediaUrl("https://evil.example/video", "video"), null);
  assert.equal(youtubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
});

test("restringe tours à lista configurada", () => {
  assert.match(normalizeExternalMediaUrl("https://my.matterport.com/show/?m=abc123", "virtual_tour") ?? "", /^https:\/\/my\.matterport\.com/);
  assert.match(normalizeExternalMediaUrl("https://sub.my.matterport.com/show/?m=abc123", "virtual_tour") ?? "", /^https:\/\/sub\.my\.matterport\.com/);
  assert.equal(normalizeExternalMediaUrl("http://my.matterport.com/show/abc", "virtual_tour"), null);
  assert.equal(normalizeExternalMediaUrl("https://fake-matterport.com/show/abc", "virtual_tour"), null);
  assert.equal(normalizeExternalMediaUrl("https://unknown.example/tour", "virtual_tour"), null);
});

test("higieniza o nome original sem utilizá-lo no caminho do Storage", () => {
  assert.equal(safeOriginalName("../foto<script>.jpg"), "..fotoscript.jpg");
});

test("aceita somente formatos canônicos recodificados para cada tipo", () => {
  assert.deepEqual(inspectProcessedImage(webpFixture(), "photo"), {
    width: 1, height: 1, mime: "image/webp", extension: "webp",
  });
  assert.deepEqual(inspectProcessedImage(pngFixture(), "floor_plan"), {
    width: 1, height: 1, mime: "image/png", extension: "png",
  });
  assert.equal(inspectProcessedImage(pngFixture(), "photo"), null);
  assert.equal(inspectProcessedImage(webpFixture(), "floor_plan"), null);
});

test("rejeita EXIF, XMP e chunks textuais antes do Storage", () => {
  assert.equal(inspectProcessedImage(webpFixture(true), "photo"), null);
  assert.equal(inspectProcessedImage(pngFixture("eXIf"), "floor_plan"), null);
  assert.equal(inspectProcessedImage(pngFixture("iTXt"), "floor_plan"), null);
});

test("remove o perfil ICC que o Canvas adiciona e reconstrói o RIFF", async () => {
  const source = extendedWebpFixture();
  assert.equal(inspectProcessedImage(source, "photo"), null);
  const sanitized = new Uint8Array(await (await stripCanvasWebpMetadata(new Blob([source], { type: "image/webp" }))).arrayBuffer());
  assert.equal(new DataView(sanitized.buffer).getUint32(4, true) + 8, sanitized.length);
  assert.doesNotMatch(String.fromCharCode(...sanitized), /ICCP|EXIF|XMP /);
  assert.deepEqual(inspectProcessedImage(sanitized, "photo"), {
    width: 1, height: 1, mime: "image/webp", extension: "webp",
  });
});
