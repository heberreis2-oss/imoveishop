import { CRM_FUNCTION_PATH, CRM_INTEGRATION_VERSION } from "./types.ts";

const encoder = new TextEncoder();

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/u.test(value) || value.length % 2 !== 0) return null;
  return Uint8Array.from(value.match(/.{2}/gu) ?? [], (pair) => Number.parseInt(pair, 16));
}

export async function sha256Hex(value: string) {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}

export function buildCanonicalString(input: {
  timestamp: string;
  nonce: string;
  idempotencyKey: string;
  payloadHash: string;
}) {
  return ["POST", CRM_FUNCTION_PATH, CRM_INTEGRATION_VERSION, input.timestamp, input.nonce, input.idempotencyKey, input.payloadHash].join("\n");
}

export async function hmacSha256Hex(secret: string, value: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return bytesToHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

export function timingSafeHexEqual(left: string, right: string) {
  const a = hexToBytes(left);
  const b = hexToBytes(right);
  if (!a || !b || a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ b[index];
  return difference === 0;
}

export async function signLeadRequest(secret: string, input: {
  body: string;
  timestamp: string;
  nonce: string;
  idempotencyKey: string;
}) {
  const payloadHash = await sha256Hex(input.body);
  const canonical = buildCanonicalString({ ...input, payloadHash });
  return `v1=${await hmacSha256Hex(secret, canonical)}`;
}

export async function verifyLeadSignature(secret: string, input: {
  signature: string;
  body: string;
  timestamp: string;
  nonce: string;
  idempotencyKey: string;
}) {
  if (!input.signature.startsWith("v1=")) return false;
  const expected = await signLeadRequest(secret, input);
  return timingSafeHexEqual(input.signature.slice(3), expected.slice(3));
}

export async function contactFingerprint(pepper: string, phone?: string, email?: string) {
  return hmacSha256Hex(pepper, `${phone ?? ""}\n${email ?? ""}`);
}
