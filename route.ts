import { errorResponse, jsonResponse } from "@/lib/http";
import { getFolderBySlug, listPhotos } from "@/lib/queries";
import { ingestFiles } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: Context) {
  const { slug } = await context.params;
  const folder = await getFolderBySlug(slug);
  if (!folder) {
    return errorResponse("Folder nie istnieje", 404);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("Nieprawidłowe dane formularza", 400);
  }

  const files = form.getAll("files").filter((entry): entry is File => entry instanceof File);
  if (files.length === 0) {
    return errorResponse("Nie wybrano żadnych zdjęć", 400);
  }
  if (files.length > 500) {
    return errorResponse("Można wgrać maksymalnie 500 zdjęć na raz", 400);
  }

  const paths = form.getAll("paths").map((entry) => String(entry ?? ""));
  const outcome = await ingestFiles(files, paths, folder.id);
  const items = await listPhotos(folder.id);

  return jsonResponse({ ...outcome, photos: items }, 201);
}
