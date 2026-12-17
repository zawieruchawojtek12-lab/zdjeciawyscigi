import { eq } from "drizzle-orm";

import { db } from "@/db";
import { folders, photos } from "@/db/schema";
import { errorResponse, jsonResponse } from "@/lib/http";
import { getFolderBySlug, listPhotos } from "@/lib/queries";
import { deleteFolderWithFiles } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: Context) {
  const { slug } = await context.params;
  const folder = await getFolderBySlug(slug);
  if (!folder) {
    return errorResponse("Folder nie istnieje", 404);
  }
  const items = await listPhotos(folder.id);
  return jsonResponse({
    folder: { ...folder, createdAt: folder.createdAt.toISOString() },
    photos: items,
  });
}

export async function PATCH(request: Request, context: Context) {
  const { slug } = await context.params;
  const folder = await getFolderBySlug(slug);
  if (!folder) {
    return errorResponse("Folder nie istnieje", 404);
  }

  let payload: { name?: unknown; description?: unknown };
  try {
    payload = await request.json();
  } catch {
    return errorResponse("Nieprawidłowy JSON", 400);
  }

  const name = payload.name === undefined ? folder.name : String(payload.name).trim();
  const description: string =
    payload.description === undefined
      ? (folder.description ?? "")
      : String(payload.description).trim();

  if (name.length < 2 || name.length > 200) {
    return errorResponse("Nazwa folderu musi mieć od 2 do 200 znaków", 400);
  }

  const [updated] = await db
    .update(folders)
    .set({
      name,
      description: description.length > 0 ? description.slice(0, 500) : null,
    })
    .where(eq(folders.id, folder.id))
    .returning();

  return jsonResponse({ folder: updated });
}

export async function DELETE(_request: Request, context: Context) {
  const { slug } = await context.params;
  const folder = await getFolderBySlug(slug);
  if (!folder) {
    return errorResponse("Folder nie istnieje", 404);
  }

  const keys = await db
    .select({ storageKey: photos.storageKey })
    .from(photos)
    .where(eq(photos.folderId, folder.id));

  await deleteFolderWithFiles(folder.id, keys.map((row) => row.storageKey));
  return jsonResponse({ ok: true });
}
