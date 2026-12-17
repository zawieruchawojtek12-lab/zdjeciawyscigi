import { getFolderBySlug } from "@/lib/queries";
import { errorResponse, jsonResponse } from "@/lib/http";
import { ingestFiles } from "@/lib/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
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

  const paths = form.getAll("paths").map((entry) => String(entry ?? ""));
  const folderSlug = String(form.get("folderSlug") ?? "").trim();

  let targetFolderId: number | null = null;
  if (folderSlug) {
    const folder = await getFolderBySlug(folderSlug);
    if (!folder) {
      return errorResponse("Folder nie istnieje", 404);
    }
    targetFolderId = folder.id;
  }

  if (files.length > 500) {
    return errorResponse("Można wgrać maksymalnie 500 zdjęć na raz", 400);
  }

  const outcome = await ingestFiles(files, paths, targetFolderId);
  return jsonResponse(outcome, 201);
}
