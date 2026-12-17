import { createReadStream } from "node:fs";
import { PassThrough } from "node:stream";
import { Readable } from "node:stream";

import { ZipArchive } from "archiver";
import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { folders, photos } from "@/db/schema";
import { errorResponse } from "@/lib/http";
import { getFolderBySlug } from "@/lib/queries";
import { contentDisposition, safeFileName } from "@/lib/slug";
import { photoPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: Context) {
  const { slug } = await context.params;
  const folder = await getFolderBySlug(slug);
  if (!folder) {
    return errorResponse("Folder nie istnieje", 404);
  }

  const rows = await db
    .select({
      id: photos.id,
      originalName: photos.originalName,
      storageKey: photos.storageKey,
    })
    .from(photos)
    .where(eq(photos.folderId, folder.id))
    .orderBy(asc(photos.createdAt), asc(photos.id));

  if (rows.length === 0) {
    return errorResponse("Ten folder nie zawiera jeszcze zdjęć", 409);
  }

  const archive = new ZipArchive({ store: true });
  const sink = new PassThrough();
  archive.pipe(sink);
  archive.on("error", (error) => {
    sink.destroy(error);
  });

  const usedNames = new Set<string>();
  for (const row of rows) {
    let name = safeFileName(row.originalName);
    if (usedNames.has(name)) {
      const dot = name.lastIndexOf(".");
      const base = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : "";
      let counter = 2;
      while (usedNames.has(`${base}-${counter}${ext}`)) counter += 1;
      name = `${base}-${counter}${ext}`;
    }
    usedNames.add(name);
    archive.append(createReadStream(photoPath(row.storageKey)), { name });
  }

  await archive.finalize();

  await db
    .update(folders)
    .set({ downloadCount: folder.downloadCount + 1 })
    .where(eq(folders.id, folder.id));

  const zipName = `${safeFileName(folder.name)}.zip`;
  const stream = Readable.toWeb(sink) as unknown as ReadableStream<Uint8Array>;

  return new Response(stream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": contentDisposition(zipName),
      "Cache-Control": "no-store",
    },
  });
}
