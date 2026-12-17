import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

export const STORAGE_ROOT =
  process.env.UPLOAD_DIR ?? path.join(process.cwd(), "storage");

const PHOTOS_DIR = path.join(STORAGE_ROOT, "photos");
const THUMBS_DIR = path.join(STORAGE_ROOT, "thumbs");

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/pjpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/tiff": "tiff",
  "image/bmp": "bmp",
};

export const SUPPORTED_MIME_TYPES = new Set(Object.keys(EXTENSIONS));
export const MAX_PHOTO_BYTES = 40 * 1024 * 1024; // 40 MB per photo

export function extensionFor(mimeType: string): string {
  return EXTENSIONS[mimeType.toLowerCase()] ?? "bin";
}

export async function ensureStorage(): Promise<void> {
  await fs.mkdir(PHOTOS_DIR, { recursive: true });
  await fs.mkdir(THUMBS_DIR, { recursive: true });
}

export function photoPath(storageKey: string): string {
  return path.join(PHOTOS_DIR, storageKey);
}

export function thumbPath(storageKey: string): string {
  return path.join(THUMBS_DIR, `${storageKey}.webp`);
}

export type StoredImage = {
  storageKey: string;
  size: number;
  width: number | null;
  height: number | null;
  hasThumb: boolean;
};

/**
 * Persists a photo on disk and creates a small webp preview next to it.
 * Fails softly: if sharp cannot handle the format we still keep the original.
 */
export async function saveImage(
  buffer: Buffer,
  mimeType: string,
): Promise<StoredImage> {
  await ensureStorage();
  const storageKey = `${randomUUID()}.${extensionFor(mimeType)}`;

  let width: number | null = null;
  let height: number | null = null;
  let hasThumb = false;

  try {
    const pipeline = sharp(buffer, { failOn: "none" }).rotate();
    const metadata = await pipeline.metadata();
    width = metadata.width ?? null;
    height = metadata.height ?? null;

    await pipeline
      .resize({ width: 720, height: 720, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(thumbPath(storageKey));
    hasThumb = true;
  } catch {
    hasThumb = false;
  }

  await fs.writeFile(photoPath(storageKey), buffer);

  return {
    storageKey,
    size: buffer.byteLength,
    width,
    height,
    hasThumb,
  };
}

export async function readImage(filePath: string): Promise<Buffer> {
  return fs.readFile(filePath);
}

export async function removeImage(storageKey: string): Promise<void> {
  await Promise.allSettled([
    fs.rm(photoPath(storageKey), { force: true }),
    fs.rm(thumbPath(storageKey), { force: true }),
  ]);
}

export async function storageUsage(): Promise<{ photos: number; bytes: number }> {
  try {
    const entries = await fs.readdir(PHOTOS_DIR, { withFileTypes: true });
    let bytes = 0;
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const stat = await fs.stat(path.join(PHOTOS_DIR, entry.name));
      bytes += stat.size;
    }
    return { photos: entries.length, bytes };
  } catch {
    return { photos: 0, bytes: 0 };
  }
}
