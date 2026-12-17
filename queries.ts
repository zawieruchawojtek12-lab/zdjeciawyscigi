import { asc, desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { folders, photos } from "@/db/schema";

export type FolderSummary = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  downloadCount: number;
  createdAt: string;
  photoCount: number;
  totalBytes: number;
  coverPhotoId: number | null;
  previewIds: number[];
};

export type PhotoSummary = {
  id: number;
  originalName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  hasThumb: boolean;
  createdAt: string;
};

export async function listFolders(): Promise<FolderSummary[]> {
  const rows = await db
    .select({
      id: folders.id,
      slug: folders.slug,
      name: folders.name,
      description: folders.description,
      downloadCount: folders.downloadCount,
      createdAt: folders.createdAt,
      photoCount: sql<number>`cast(count(${photos.id}) as int)`,
      totalBytes: sql<number>`cast(coalesce(sum(${photos.size}), 0) as bigint)`,
    })
    .from(folders)
    .leftJoin(photos, eq(photos.folderId, folders.id))
    .groupBy(folders.id)
    .orderBy(desc(folders.createdAt));

  const previews = await db
    .select({
      folderId: photos.folderId,
      id: photos.id,
      createdAt: photos.createdAt,
    })
    .from(photos)
    .orderBy(asc(photos.createdAt));

  const grouped = new Map<number, number[]>();
  for (const row of previews) {
    const list = grouped.get(row.folderId) ?? [];
    if (list.length < 4) list.push(row.id);
    grouped.set(row.folderId, list);
  }

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    downloadCount: row.downloadCount,
    createdAt: row.createdAt.toISOString(),
    photoCount: Number(row.photoCount ?? 0),
    totalBytes: Number(row.totalBytes ?? 0),
    coverPhotoId: grouped.get(row.id)?.[0] ?? null,
    previewIds: grouped.get(row.id) ?? [],
  }));
}

export async function getFolderBySlug(slug: string) {
  const [folder] = await db
    .select()
    .from(folders)
    .where(eq(folders.slug, slug))
    .limit(1);
  return folder ?? null;
}

export async function listPhotos(folderId: number): Promise<PhotoSummary[]> {
  const rows = await db
    .select()
    .from(photos)
    .where(eq(photos.folderId, folderId))
    .orderBy(asc(photos.createdAt), asc(photos.id));

  return rows.map((row) => ({
    id: row.id,
    originalName: row.originalName,
    mimeType: row.mimeType,
    size: row.size,
    width: row.width,
    height: row.height,
    hasThumb: row.hasThumb === 1,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getPhoto(id: number) {
  const [photo] = await db.select().from(photos).where(eq(photos.id, id)).limit(1);
  return photo ?? null;
}

export async function folderHasPhotos(folderId: number): Promise<boolean> {
  const [row] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(photos)
    .where(eq(photos.folderId, folderId));
  return Number(row?.count ?? 0) > 0;
}
