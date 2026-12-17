import { eq } from "drizzle-orm";

import { db } from "@/db";
import { photos } from "@/db/schema";
import { errorResponse, streamFile } from "@/lib/http";
import { getPhoto } from "@/lib/queries";
import { safeFileName } from "@/lib/slug";
import { photoPath, removeImage, thumbPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const photoId = Number(id);
  if (!Number.isInteger(photoId) || photoId <= 0) {
    return errorResponse("Nieprawidłowy identyfikator", 400);
  }

  const photo = await getPhoto(photoId);
  if (!photo) {
    return errorResponse("Zdjęcie nie istnieje", 404);
  }

  const mode = new URL(request.url).searchParams.get("mode");
  const wantThumb = mode === "thumb" && photo.hasThumb === 1;

  const filePath = wantThumb ? thumbPath(photo.storageKey) : photoPath(photo.storageKey);
  const fileName = wantThumb
    ? `${safeFileName(photo.originalName)}.webp`
    : safeFileName(photo.originalName);

  try {
    return streamFile(filePath, {
      contentType: wantThumb ? "image/webp" : photo.mimeType,
      fileName,
      download: mode === "download",
    });
  } catch {
    return errorResponse("Nie udało się odczytać pliku", 404);
  }
}

export async function DELETE(_request: Request, context: Context) {
  const { id } = await context.params;
  const photoId = Number(id);
  if (!Number.isInteger(photoId) || photoId <= 0) {
    return errorResponse("Nieprawidłowy identyfikator", 400);
  }

  const photo = await getPhoto(photoId);
  if (!photo) {
    return errorResponse("Zdjęcie nie istnieje", 404);
  }

  await removeImage(photo.storageKey);
  await db.delete(photos).where(eq(photos.id, photoId));

  return Response.json({ ok: true });
}
