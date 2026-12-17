/**
 * Seeds one demo gallery folder from the photos in `public/seed`.
 * Safe to run repeatedly — it skips work when the folder already exists.
 *
 *   node scripts/seed.mjs
 */
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";
import { Pool } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

const SLUG = "wakacje-w-tatrach";
const NAME = "Wakacje w Tatrach";
const DESCRIPTION = "Przykładowa galeria — możesz ją otworzyć, pobrać jako ZIP albo usunąć.";
const CREATED_AT = new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString();

const storageRoot = path.join(process.cwd(), "storage");
const photosDir = path.join(storageRoot, "photos");
const thumbsDir = path.join(storageRoot, "thumbs");
const seedDir = path.join(process.cwd(), "public", "seed");

async function main() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  try {
    const existing = await pool.query("select id from folders where slug = $1", [SLUG]);
    if (existing.rowCount > 0) {
      console.log("Demo folder już istnieje — pomijam.");
      return;
    }

    await mkdir(photosDir, { recursive: true });
    await mkdir(thumbsDir, { recursive: true });

    const files = (await readdir(seedDir)).filter((name) => /\.jpe?g$/i.test(name)).sort();
    if (files.length === 0) {
      console.log("Brak zdjęć w public/seed.");
      return;
    }

    const folder = await pool.query(
      `insert into folders (slug, name, description, download_count, created_at)
       values ($1, $2, $3, 3, $4) returning id`,
      [SLUG, NAME, DESCRIPTION, CREATED_AT],
    );
    const folderId = folder.rows[0].id;

    for (const [index, name] of files.entries()) {
      const buffer = await readFile(path.join(seedDir, name));
      const key = `${randomUUID()}.jpg`;
      await writeFile(path.join(photosDir, key), buffer);

      const image = sharp(buffer, { failOn: "none" }).rotate();
      const metadata = await image.metadata();
      await image
        .resize({ width: 720, height: 720, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 })
        .toFile(path.join(thumbsDir, `${key}.webp`));

      await pool.query(
        `insert into photos (folder_id, storage_key, original_name, mime_type, size, width, height, has_thumb, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, 1, $8)`,
        [
          folderId,
          key,
          name.replace(/\.jpe?g$/i, ".jpg"),
          "image/jpeg",
          buffer.byteLength,
          metadata.width ?? null,
          metadata.height ?? null,
          new Date(Date.now() - 1000 * 60 * 60 * 26 + index * 60000).toISOString(),
        ],
      );
    }

    console.log(`Dodano folder „${NAME}” z ${files.length} zdjęciami.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
