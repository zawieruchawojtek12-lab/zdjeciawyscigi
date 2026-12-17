import { eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { folders, photos } from "@/db/schema";
import { uniqueSlug } from "@/lib/slug";
import {
  MAX_PHOTO_BYTES,
  SUPPORTED_MIME_TYPES,
  removeImage,
  saveImage,
} from "@/lib/storage";

export type SkippedFile = { name: string; reason: string };

export type IngestOutcome = {
  added: number;
  skipped: SkippedFile[];
  touchedFolders: { slug: string; name: string; added: number; created: boolean }[];
};

type Incoming = { file: File; relativePath: string };

function topLevelFolder(relativePath: string): string | null {
  const parts = relativePath.split(/[\\/]+/).filter(Boolean);
  if (parts.length < 2) return null;
  return parts[0].trim().slice(0, 200);
}

function splitIncoming(files: File[], paths: string[]): Incoming[] {
  return files.map((file, index) => ({
    file,
    relativePath: paths[index] ?? "",
  }));
}

function validate(file: File): string | null {
  const type = (file.type || "").toLowerCase();
  if (file.size === 0) return "Plik jest pusty";
  if (!SUPPORTED_MIME_TYPES.has(type)) return "Nieobsługiwany format";
  if (file.size > MAX_PHOTO_BYTES) return "Plik jest za duży (limit 40 MB)";
  return null;
}

async function findFolderByName(name: string) {
  const [row] = await db
    .select()
    .from(folders)
    .where(sql`lower(${folders.name}) = lower(${name})`)
    .limit(1);
  return row ?? null;
}

async function createFolder(name: string, description: string | null) {
  const existingSlugs = await db.select({ slug: folders.slug }).from(folders);
  const taken = new Set(existingSlugs.map((row) => row.slug));
  const slug = uniqueSlug(name, taken);
  const [row] = await db
    .insert(folders)
    .values({ slug, name, description })
    .returning();
  return row;
}

async function persistPhoto(file: File, folderId: number) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const stored = await saveImage(buffer, file.type.toLowerCase());
  const originalName = file.name || `zdjecie.${stored.storageKey.split(".").pop()}`;
  await db.insert(photos).values({
    folderId,
    storageKey: stored.storageKey,
    originalName: originalName.slice(0, 300),
    mimeType: file.type.toLowerCase(),
    size: stored.size,
    width: stored.width,
    height: stored.height,
    hasThumb: stored.hasThumb ? 1 : 0,
  });
}

/**
 * Saves a batch of uploaded files. When files come from a directory picker we
 * group them by their top-level folder name and create one gallery folder each.
 */
export async function ingestFiles(
  files: File[],
  paths: string[],
  targetFolderId: number | null,
): Promise<IngestOutcome> {
  const incoming = splitIncoming(files, paths);
  const skipped: SkippedFile[] = [];
  const accepted: Incoming[] = [];

  for (const item of incoming) {
    const reason = validate(item.file);
    if (reason) {
      skipped.push({ name: item.file.name || "plik", reason });
    } else {
      accepted.push(item);
    }
  }

  const groups = new Map<string, Incoming[]>();
  const fallbackKey = "__root__";

  for (const item of accepted) {
    const key =
      targetFolderId === null ? (topLevelFolder(item.relativePath) ?? fallbackKey) : fallbackKey;
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }

  const touchedFolders: IngestOutcome["touchedFolders"] = [];
  let added = 0;

  for (const [key, items] of groups) {
    let folderId: number;
    let folderName: string;
    let folderSlug: string;
    let created = false;

    if (targetFolderId !== null) {
      const [existing] = await db
        .select()
        .from(folders)
        .where(eq(folders.id, targetFolderId))
        .limit(1);
      if (!existing) continue;
      folderId = existing.id;
      folderName = existing.name;
      folderSlug = existing.slug;
    } else if (key === fallbackKey) {
      const name = items[0]?.relativePath?.trim() || "Nowy folder";
      const existing = await findFolderByName(name);
      if (existing) {
        folderId = existing.id;
        folderName = existing.name;
        folderSlug = existing.slug;
      } else {
        const createdFolder = await createFolder(name, null);
        folderId = createdFolder.id;
        folderName = createdFolder.name;
        folderSlug = createdFolder.slug;
        created = true;
      }
    } else {
      const existing = await findFolderByName(key);
      if (existing) {
        folderId = existing.id;
        folderName = existing.name;
        folderSlug = existing.slug;
      } else {
        const createdFolder = await createFolder(key, null);
        folderId = createdFolder.id;
        folderName = createdFolder.name;
        folderSlug = createdFolder.slug;
        created = true;
      }
    }

    let folderAdded = 0;
    const CONCURRENCY = 4;
    for (let i = 0; i < items.length; i += CONCURRENCY) {
      const batch = items.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map(async (item) => {
          try {
            await persistPhoto(item.file, folderId);
            folderAdded += 1;
          } catch (error) {
            skipped.push({
              name: item.file.name || "plik",
              reason: error instanceof Error ? error.message : "Błąd zapisu",
            });
          }
        }),
      );
    }

    added += folderAdded;
    touchedFolders.push({ slug: folderSlug, name: folderName, added: folderAdded, created });
  }

  return { added, skipped, touchedFolders };
}

export async function deleteFolderWithFiles(folderId: number, storageKeys: string[]) {
  await Promise.all(storageKeys.map((key) => removeImage(key)));
  await db.delete(photos).where(eq(photos.folderId, folderId));
  await db.delete(folders).where(eq(folders.id, folderId));
}
