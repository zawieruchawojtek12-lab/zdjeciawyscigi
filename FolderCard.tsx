import Link from "next/link";

import type { FolderSummary } from "@/lib/queries";
import { formatBytes, formatPolishDate, plural } from "@/lib/slug";

export default function FolderCard({ folder }: { folder: FolderSummary }) {
  const previews = folder.previewIds;

  return (
    <article className="group rise flex flex-col gap-4">
      <Link
        href={`/f/${folder.slug}`}
        className="relative block overflow-hidden rounded-[26px] border border-hair bg-hair/40"
      >
        <div className="grid aspect-[5/4] grid-cols-2 gap-1">
          {previews.length === 0 ? (
            <div className="col-span-2 grid place-items-center">
              <span className="text-xs tracking-[0.14em] text-muted uppercase">
                Brak zdjęć
              </span>
            </div>
          ) : (
            <>
              {previews.map((id) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={id}
                  src={`/api/photos/${id}?mode=thumb`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
                    previews.length === 1 ? "col-span-2" : ""
                  }`}
                />
              ))}
              {previews.length < 4
                ? Array.from({ length: 4 - previews.length }).map((_, index) => (
                    <div
                      key={`filler-${index}`}
                      className="hidden h-full w-full bg-hair/60 sm:block"
                    />
                  ))
                : null}
            </>
          )}
        </div>
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="display-tight m-0 truncate text-[1.35rem]">
            <Link href={`/f/${folder.slug}`} className="hover:opacity-70">
              {folder.name}
            </Link>
          </h3>
          <p className="m-0 mt-1 text-sm text-muted">
            {plural(folder.photoCount, "zdjęcie", "zdjęcia", "zdjęć")} ·{" "}
            {formatBytes(folder.totalBytes)} · {formatPolishDate(folder.createdAt)}
          </p>
          {folder.description ? (
            <p className="m-0 mt-1.5 line-clamp-1 text-sm text-muted/80">
              {folder.description}
            </p>
          ) : null}
        </div>
        {folder.photoCount > 0 ? (
          <a
            href={`/api/folders/${folder.slug}/zip`}
            className="mt-0.5 shrink-0 rounded-full border border-hair px-3.5 py-2 text-xs whitespace-nowrap text-muted transition-colors hover:border-ink hover:text-ink"
          >
            ⬇ ZIP
          </a>
        ) : null}
      </div>
    </article>
  );
}
