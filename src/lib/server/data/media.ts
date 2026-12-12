import "server-only";

import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import { col, dataDir, type CategoryRecord, type ProductRecord } from "@/lib/server/db";

/**
 * Uploaded images. Files are validated by their content (not their name or
 * the browser's MIME type), re-encoded with sharp (which strips metadata and
 * any payload hidden in the original), resized, and stored under a
 * content-hash name, so identical uploads are stored once and URLs can be
 * cached forever. Only the URL and dimensions are saved in the database.
 *
 * Storage is the local disk (DATA_DIR/uploads), served by /media/[...key].
 * To use S3/R2/GCS instead, implement MediaStorage and return it from
 * storage(); nothing else changes.
 */
export interface MediaStorage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
  /** Public URL for a key. */
  url(key: string): string;
  /** Key for a public URL, or null if the URL is not ours. */
  keyOf(url: string): string | null;
}

function uploadsDir() {
  return path.join(dataDir(), "uploads");
}

const KEY = /^[a-f0-9]{2}\/[a-f0-9]{32}\.(webp|png)$/;

const localStorage: MediaStorage = {
  async put(key, data) {
    const file = path.join(uploadsDir(), key);
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(/*turbopackIgnore: true*/ tmp, data);
    await fs.rename(/*turbopackIgnore: true*/ tmp, /*turbopackIgnore: true*/ file);
  },
  async get(key) {
    if (!KEY.test(key)) return null;
    try {
      return await fs.readFile(/*turbopackIgnore: true*/ path.join(uploadsDir(), key));
    } catch {
      return null;
    }
  },
  async remove(key) {
    if (!KEY.test(key)) return;
    await fs.rm(/*turbopackIgnore: true*/ path.join(uploadsDir(), key), { force: true });
  },
  url: (key) => `/media/${key}`,
  keyOf(url) {
    const m = /^\/media\/(.+)$/.exec(url);
    return m && KEY.test(m[1]) ? m[1] : null;
  },
};

export function storage(): MediaStorage {
  return localStorage;
}

export const MAX_UPLOAD_BYTES = Math.max(1, Number(process.env.UPLOAD_MAX_MB) || 8) * 1024 * 1024;
export const MAX_DIMENSION = 2400;

/** Recognise an image from its first bytes. */
export function sniffImage(buf: Buffer): "jpeg" | "png" | "webp" | "gif" | "avif" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.toString("ascii", 0, 4) === "GIF8") return "gif";
  if (buf.toString("ascii", 4, 8) === "ftyp" && /^avi[fs]$/.test(buf.toString("ascii", 8, 12))) return "avif";
  return null;
}

export class UploadError extends Error {}

export interface StoredImage {
  url: string;
  width: number;
  height: number;
  bytes: number;
}

export async function storeImage(input: Buffer): Promise<StoredImage> {
  if (input.length > MAX_UPLOAD_BYTES) throw new UploadError(`Images must be ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB or smaller.`);
  const kind = sniffImage(input);
  if (!kind) throw new UploadError("Only JPEG, PNG, WebP, AVIF or GIF images are accepted.");
  const { default: sharp } = await import("sharp");
  let out: { data: Buffer; info: { width: number; height: number } };
  try {
    const img = sharp(input, { limitInputPixels: 50_000_000, animated: false, failOn: "error" });
    const meta = await img.metadata();
    if (!meta.width || !meta.height) throw new UploadError("That image could not be read.");
    if (meta.width < 200 || meta.height < 200) throw new UploadError("Images must be at least 200 × 200 pixels.");
    out = await img
      .rotate() // honour EXIF orientation before metadata is stripped
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .toBuffer({ resolveWithObject: true });
  } catch (err) {
    if (err instanceof UploadError) throw err;
    throw new UploadError("That file is not a valid image.");
  }
  const hash = createHash("sha256").update(out.data).digest("hex").slice(0, 32);
  const key = `${hash.slice(0, 2)}/${hash}.webp`;
  const s = storage();
  if (!(await s.get(key))) await s.put(key, out.data, "image/webp");
  return { url: s.url(key), width: out.info.width, height: out.info.height, bytes: out.data.length };
}

/** Delete uploaded files that no product or category references any more. */
export async function releaseMedia(urls: string[]) {
  const s = storage();
  for (const url of new Set(urls)) {
    const key = s.keyOf(url);
    if (!key) continue;
    const [p, c] = await Promise.all([
      col<ProductRecord>("products").count({ "images.url": url }),
      col<CategoryRecord>("categories").count({ image: url }),
    ]);
    if (!p && !c) await s.remove(key).catch(() => undefined);
  }
}
