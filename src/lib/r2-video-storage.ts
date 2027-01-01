import "server-only";
import { createHash, createHmac, randomUUID } from "node:crypto";

export const HOME_VIDEO_BUCKET = "heber-reis-imoveis-videos";
export const MAX_HOME_VIDEO_BYTES = 20 * 1024 * 1024;

function config() {
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) throw new Error("Configuração do Cloudflare R2 ausente.");
  return { accountId, accessKeyId, secretAccessKey };
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();
const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");
const stamp = (date = new Date()) => date.toISOString().replace(/[:-]|\.\d{3}/g, "");

function signingKey(secret: string, date: string) {
  const day = date.slice(0, 8);
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, day), "auto"), "s3"), "aws4_request");
}

export function createVideoObjectKey(position: number) {
  return `home/video-${position}/${randomUUID()}.mp4`;
}

export function presignVideoUpload(objectKey: string, contentType = "video/mp4") {
  const { accountId, accessKeyId, secretAccessKey } = config();
  const now = stamp();
  const day = now.slice(0, 8);
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const path = `/${HOME_VIDEO_BUCKET}/${encodeKey(objectKey)}`;
  const credential = `${accessKeyId}/${day}/auto/s3/aws4_request`;
  const params = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": now,
    "X-Amz-Expires": "900",
    "X-Amz-SignedHeaders": "content-type;host",
  });
  params.sort();
  const canonical = `PUT\n${path}\n${params}\ncontent-type:${contentType}\nhost:${host}\n\ncontent-type;host\nUNSIGNED-PAYLOAD`;
  const scope = `${day}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${now}\n${scope}\n${hash(canonical)}`;
  const signature = createHmac("sha256", signingKey(secretAccessKey, now)).update(stringToSign).digest("hex");
  return { url: `https://${host}${path}?${params}&X-Amz-Signature=${signature}`, headers: { "Content-Type": contentType } };
}

export async function requestVideoObject(objectKey: string, method: "GET" | "HEAD" | "DELETE", range?: string) {
  const { accountId, accessKeyId, secretAccessKey } = config();
  const now = stamp();
  const day = now.slice(0, 8);
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const path = `/${HOME_VIDEO_BUCKET}/${encodeKey(objectKey)}`;
  const signedHeaders = range ? "host;range;x-amz-content-sha256;x-amz-date" : "host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = `host:${host}\n${range ? `range:${range}\n` : ""}x-amz-content-sha256:UNSIGNED-PAYLOAD\nx-amz-date:${now}\n`;
  const canonical = `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\nUNSIGNED-PAYLOAD`;
  const scope = `${day}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${now}\n${scope}\n${hash(canonical)}`;
  const signature = createHmac("sha256", signingKey(secretAccessKey, now)).update(stringToSign).digest("hex");
  const headers: Record<string, string> = {
    Host: host,
    "x-amz-content-sha256": "UNSIGNED-PAYLOAD",
    "x-amz-date": now,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (range) headers.Range = range;
  return fetch(`https://${host}${path}`, { method, headers, cache: "no-store" });
}
