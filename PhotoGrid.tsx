"use client";

import { useCallback, useEffect, useState } from "react";

export type GridPhoto = {
  id: number;
  originalName: string;
  size: number;
  width: number | null;
  height: number | null;
  hasThumb: boolean;
};

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** exponent;
  return `${value >= 10 || exponent === 0 ? Math.round(value) : value.toFixed(1)} ${units[exponent]}`;
}

export default function PhotoGrid({ photos }: { photos: GridPhoto[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const active = activeIndex === null ? null : photos[activeIndex];

  const close = useCallback(() => setActiveIndex(null), []);
  const step = useCallback(
    (delta: number) => {
      setActiveIndex((current) => {
        if (current === null) return current;
        return (current + delta + photos.length) % photos.length;
      });
    },
    [photos.length],
  );

  useEffect(() => {
    if (activeIndex === null) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [activeIndex, close, step]);

  if (photos.length === 0) {
    return (
      <div className="rounded-[28px] border border-dashed border-hair px-8 py-16 text-center">
        <p className="display-tight m-0 text-[1.5rem]">Ten folder jest pusty</p>
        <p className="m-0 mt-2 text-sm text-muted">
          Dodaj zdjęcia przyciskiem powyżej — przeciąganie też działa.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 [&>*]:mb-3">
        {photos.map((photo, index) => {
          const src = photo.hasThumb
            ? `/api/photos/${photo.id}?mode=thumb`
            : `/api/photos/${photo.id}`;
          const ratio =
            photo.width && photo.height
              ? `${photo.width} / ${photo.height}`
              : "1 / 1";
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              className="group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-hair bg-hair/40 break-inside-avoid"
              style={{ aspectRatio: ratio }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={photo.originalName}
                loading={index < 8 ? "eager" : "lazy"}
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <span className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-1.5 text-[11px] text-muted opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                <span className="truncate">{photo.originalName}</span>
                <span className="shrink-0">{formatBytes(photo.size)}</span>
              </span>
            </button>
          );
        })}
      </div>

      {active ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-white/96 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={active.originalName}
          onClick={close}
        >
          <div className="flex items-center justify-between gap-4 border-b border-hair px-5 py-4">
            <div className="min-w-0">
              <p className="m-0 truncate text-sm font-medium">
                {active.originalName}
              </p>
              <p className="m-0 text-xs text-muted">
                {(activeIndex ?? 0) + 1} z {photos.length} ·{" "}
                {formatBytes(active.size)}
                {active.width && active.height
                  ? ` · ${active.width}×${active.height}`
                  : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href={`/api/photos/${active.id}?mode=download`}
                onClick={(event) => event.stopPropagation()}
                className="rounded-full bg-ink px-4 py-2 text-xs text-white transition-opacity hover:opacity-80"
              >
                Pobierz
              </a>
              <button
                type="button"
                onClick={close}
                className="grid h-9 w-9 place-items-center rounded-full border border-hair text-sm transition-colors hover:bg-hair/60"
                aria-label="Zamknij"
              >
                ✕
              </button>
            </div>
          </div>

          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
            onClick={(event) => event.stopPropagation()}
            onTouchStart={(event) => {
              const touch = event.touches[0]?.clientX ?? 0;
              (event.currentTarget as HTMLElement & { _x?: number })._x = touch;
            }}
            onTouchEnd={(event) => {
              const start =
                (event.currentTarget as HTMLElement & { _x?: number })._x ?? 0;
              const end = event.changedTouches[0]?.clientX ?? start;
              if (Math.abs(end - start) > 50) {
                step(end < start ? 1 : -1);
              }
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={active.id}
              src={`/api/photos/${active.id}`}
              alt={active.originalName}
              className="max-h-full max-w-full rounded-2xl object-contain shadow-[0_24px_80px_rgba(16,16,18,0.12)]"
            />

            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="absolute left-3 grid h-11 w-11 place-items-center rounded-full border border-hair bg-white text-lg shadow-sm transition-colors hover:bg-hair/60 sm:left-8"
                  aria-label="Poprzednie zdjęcie"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="absolute right-3 grid h-11 w-11 place-items-center rounded-full border border-hair bg-white text-lg shadow-sm transition-colors hover:bg-hair/60 sm:right-8"
                  aria-label="Następne zdjęcie"
                >
                  ›
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
