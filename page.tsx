import type { Metadata } from "next";
import Link from "next/link";

import FolderToolbar from "@/components/FolderToolbar";
import PhotoGrid from "@/components/PhotoGrid";
import { getFolderBySlug, listPhotos } from "@/lib/queries";
import { formatBytes, formatPolishDate, plural } from "@/lib/slug";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const folder = await getFolderBySlug(slug);
  if (!folder) {
    return { title: "Folder nie istnieje · Fotofolder" };
  }
  const photos = await listPhotos(folder.id);
  return {
    title: `${folder.name} · Fotofolder`,
    description:
      folder.description ??
      `${plural(photos.length, "zdjęcie", "zdjęcia", "zdjęć")} do obejrzenia i pobrania.`,
    openGraph: {
      title: folder.name,
      description: folder.description ?? "Galeria zdjęć do pobrania.",
    },
  };
}

export default async function FolderPage({ params }: PageProps) {
  const { slug } = await params;
  const folder = await getFolderBySlug(slug);

  if (!folder) {
    return (
      <div className="mx-auto w-full max-w-3xl px-6 py-24 text-center">
        <h1 className="display-tight m-0 text-[2.4rem]">Nie ma takiego folderu</h1>
        <p className="mt-3 text-muted">
          Link mógł zostać usunięty lub wpisano go z błędem.
        </p>
        <Link
          href="/"
          className="mt-8 inline-block rounded-full bg-ink px-7 py-3.5 text-sm text-white"
        >
          Wróć na stronę główną
        </Link>
      </div>
    );
  }

  const photos = await listPhotos(folder.id);
  const totalBytes = photos.reduce((sum, photo) => sum + photo.size, 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-12 lg:py-16">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
      >
        ← Wszystkie foldery
      </Link>

      <header className="rise mt-8 space-y-6 border-b border-hair pb-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="m-0 text-xs tracking-[0.14em] text-muted uppercase">
              Galeria do pobrania
            </p>
            <h1 className="display-tight m-0 mt-3 text-[clamp(2.2rem,6vw,3.6rem)]">
              {folder.name}
            </h1>
            {folder.description ? (
              <p className="m-0 mt-4 max-w-xl text-[1.02rem] leading-relaxed text-muted">
                {folder.description}
              </p>
            ) : null}
          </div>
          <dl className="m-0 grid grid-cols-2 gap-x-10 gap-y-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="m-0 text-muted">Zdjęcia</dt>
              <dd className="m-0 mt-1 text-[1.25rem]">{photos.length}</dd>
            </div>
            <div>
              <dt className="m-0 text-muted">Rozmiar</dt>
              <dd className="m-0 mt-1 text-[1.25rem]">{formatBytes(totalBytes)}</dd>
            </div>
            <div>
              <dt className="m-0 text-muted">Pobrania</dt>
              <dd className="m-0 mt-1 text-[1.25rem]">{folder.downloadCount}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="m-0 text-muted">Utworzono</dt>
              <dd className="m-0 mt-1">{formatPolishDate(folder.createdAt)}</dd>
            </div>
          </dl>
        </div>

        <FolderToolbar
          slug={folder.slug}
          name={folder.name}
          description={folder.description ?? ""}
          photoCount={photos.length}
        />
      </header>

      <section className="mt-10">
        <PhotoGrid photos={photos} />
      </section>

      <p className="mt-12 border-t border-hair pt-6 text-sm text-muted">
        Chcesz wysłać tę galerię dalej? Skopiuj link powyżej — odbiorca nie musi
        mieć konta.
      </p>
    </div>
  );
}
