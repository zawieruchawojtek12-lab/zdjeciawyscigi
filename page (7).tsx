import Image from "next/image";

import FolderCard from "@/components/FolderCard";
import UploadPanel from "@/components/UploadPanel";
import { listFolders } from "@/lib/queries";
import { plural } from "@/lib/slug";
import { storageUsage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [folders, usage] = await Promise.all([listFolders(), storageUsage()]);
  const totalPhotos = folders.reduce((sum, folder) => sum + folder.photoCount, 0);

  return (
    <div>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative border-b border-hair">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div className="rise space-y-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-hair px-4 py-1.5 text-xs tracking-[0.14em] text-muted uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-ink" />
              Bez logowania · bez limitów
            </span>
            <h1 className="display-tight m-0 text-[clamp(2.6rem,7vw,4.7rem)]">
              Wrzuć folder
              <br />
              ze zdjęciami.
              <br />
              <span className="italic text-muted">
                Reszta pobiera jednym kliknięciem.
              </span>
            </h1>
            <p className="m-0 max-w-lg text-[1.05rem] leading-relaxed text-muted">
              Przeciągnij cały folder z dysku — zamienimy go w elegancką galerię z
              krótkim linkiem. Bliscy otwierają go na telefonie i wciskają
              „Pobierz wszystko”.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#dodaj"
                className="rounded-full bg-ink px-7 py-3.5 text-sm text-white transition-opacity hover:opacity-80"
              >
                Dodaj folder ze zdjęciami
              </a>
              <a
                href="#foldery"
                className="rounded-full border border-hair px-7 py-3.5 text-sm transition-colors hover:bg-hair/50"
              >
                {folders.length > 0
                  ? `Zobacz ${plural(folders.length, "folder", "foldery", "folderów")}`
                  : "Zobacz, jak to działa"}
              </a>
            </div>
            <dl className="m-0 grid max-w-md grid-cols-3 gap-4 border-t border-hair pt-6 text-sm">
              <div>
                <dt className="m-0 text-muted">Zdjęć w bazie</dt>
                <dd className="m-0 mt-1 text-[1.25rem]">{totalPhotos}</dd>
              </div>
              <div>
                <dt className="m-0 text-muted">Folderów</dt>
                <dd className="m-0 mt-1 text-[1.25rem]">{folders.length}</dd>
              </div>
              <div>
                <dt className="m-0 text-muted">Zajęte miejsce</dt>
                <dd className="m-0 mt-1 text-[1.25rem]">
                  {usage.bytes >= 1024 ** 3
                    ? `${(usage.bytes / 1024 ** 3).toFixed(1)} GB`
                    : `${Math.max(1, Math.round(usage.bytes / 1024 ** 2))} MB`}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rise relative aspect-[4/5] w-full overflow-hidden rounded-[32px] border border-hair bg-hair/40">
            <Image
              src="/images/hero-collage.jpg"
              alt="Rozłożone odbitki fotograficzne na białym tle"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* ── Upload ───────────────────────────────────────────── */}
      <section id="dodaj" className="border-b border-hair">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="m-0 text-xs tracking-[0.14em] text-muted uppercase">
                Krok 1
              </p>
              <h2 className="display-tight m-0 mt-2 text-[clamp(2rem,4vw,2.8rem)]">
                Dodaj zdjęcia
              </h2>
            </div>
            <p className="m-0 max-w-sm text-sm text-muted">
              Najprościej: przeciągnij folder z Eksploratora lub Findera prosto w
              ramkę poniżej.
            </p>
          </div>
          <UploadPanel />
        </div>
      </section>

      {/* ── Folders ──────────────────────────────────────────── */}
      <section id="foldery" className="border-b border-hair">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="m-0 text-xs tracking-[0.14em] text-muted uppercase">
                Krok 2
              </p>
              <h2 className="display-tight m-0 mt-2 text-[clamp(2rem,4vw,2.8rem)]">
                Twoje foldery
              </h2>
            </div>
            <p className="m-0 text-sm text-muted">
              {folders.length > 0
                ? "Każdy folder ma własny, publiczny link do pobrania."
                : "Pojawią się tutaj, gdy tylko coś wgrasz."}
            </p>
          </div>

          {folders.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-hair px-8 py-20 text-center">
              <p className="display-tight m-0 text-[1.6rem]">Jeszcze pusto 🤍</p>
              <p className="m-0 mt-2 text-sm text-muted">
                Przeciągnij folder ze zdjęciami wyżej — pierwsza galeria powstanie w
                kilka sekund.
              </p>
            </div>
          ) : (
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {folders.map((folder) => (
                <FolderCard key={folder.id} folder={folder} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section id="jak-to-dziala">
        <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-20">
          <h2 className="display-tight m-0 text-[clamp(2rem,4vw,2.8rem)]">
            Jak to działa
          </h2>
          <ol className="m-0 mt-10 grid list-none gap-8 p-0 sm:grid-cols-3">
            {[
              {
                step: "01",
                title: "Wrzuć folder",
                body: "Przeciągnij cały katalog albo wybierz go z dysku. Podfoldery zamieniamy w osobne galerie.",
              },
              {
                step: "02",
                title: "Wyślij link",
                body: "Każdy folder dostaje krótki adres. Kopiujesz go jednym kliknięciem i wysyłasz na Messengerze czy WhatsAppie.",
              },
              {
                step: "03",
                title: "Inni pobierają",
                body: "Bliscy oglądają zdjęcia w przeglądarce i pobierają wszystko jako jeden plik ZIP — bez konta i logowania.",
              },
            ].map((item) => (
              <li key={item.step} className="rise border-t border-hair pt-6">
                <span className="text-xs tracking-[0.14em] text-muted uppercase">
                  {item.step}
                </span>
                <h3 className="display-tight m-0 mt-3 text-[1.5rem]">{item.title}</h3>
                <p className="m-0 mt-2 text-sm leading-relaxed text-muted">
                  {item.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
