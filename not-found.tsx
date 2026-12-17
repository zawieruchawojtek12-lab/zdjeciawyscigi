import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[70vh] w-full max-w-3xl place-items-center px-6 text-center">
      <div className="rise">
        <p className="m-0 text-xs tracking-[0.14em] text-muted uppercase">404</p>
        <h1 className="display-tight m-0 mt-4 text-[clamp(2.2rem,6vw,3.4rem)]">
          Nie ma takiej strony
        </h1>
        <p className="mt-4 text-muted">
          Folder mógł zostać usunięty albo link został przekopiowany z błędem.
        </p>
        <Link
          href="/"
          className="mt-8 inline-block rounded-full bg-ink px-7 py-3.5 text-sm text-white transition-opacity hover:opacity-80"
        >
          Wróć do folderów
        </Link>
      </div>
    </div>
  );
}
