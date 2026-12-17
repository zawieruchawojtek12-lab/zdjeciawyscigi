import { desc } from "drizzle-orm";

import { db } from "@/db";
import { folders } from "@/db/schema";
import { errorResponse, jsonResponse } from "@/lib/http";
import { listFolders } from "@/lib/queries";
import { uniqueSlug } from "@/lib/slug";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const data = await listFolders();
  return jsonResponse({ folders: data });
}

export async function POST(request: Request) {
  let payload: { name?: unknown; description?: unknown };
  try {
    payload = await request.json();
  } catch {
    return errorResponse("Nieprawidłowy JSON", 400);
  }

  const name = String(payload.name ?? "").trim();
  const description = String(payload.description ?? "").trim();

  if (name.length < 2) {
    return errorResponse("Nazwa folderu musi mieć co najmniej 2 znaki", 400);
  }
  if (name.length > 200) {
    return errorResponse("Nazwa folderu jest zbyt długa", 400);
  }

  const existing = await db
    .select({ slug: folders.slug })
    .from(folders)
    .orderBy(desc(folders.id));
  const slug = uniqueSlug(name, new Set(existing.map((row) => row.slug)));

  const [folder] = await db
    .insert(folders)
    .values({
      slug,
      name,
      description: description.length > 0 ? description.slice(0, 500) : null,
    })
    .returning();

  return jsonResponse({ folder }, 201);
}
