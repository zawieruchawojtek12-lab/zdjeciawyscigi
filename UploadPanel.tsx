"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Picked = { file: File; path: string };
type Outcome = {
  added: number;
  skipped: { name: string; reason: string }[];
  touchedFolders: { slug: string; name: string; added: number; created: boolean }[];
};

const MAX_FILES = 500;

function defaultFolderName(): string {
  const now = new Date();
  const label = new Intl.DateTimeFormat("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return `Zdjęcia ${label}`;
}

function relativePathOf(file: File): string {
  const candidate = file as File & { webkitRelativePath?: string };
  return candidate.webkitRelativePath && candidate.webkitRelativePath.length > 0
    ? candidate.webkitRelativePath
    : "";
}

function groupOf(picked: Picked, fallback: string): string {
  const parts = picked.path.split(/[\\/]+/).filter(Boolean);
  if (parts.length >= 2) return parts[0];
  return fallback;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value >= 10 || exponent === 0 ? Math.round(value) : value.toFixed(1)} ${units[exponent]}`;
}

async function walkEntry(
  entry: FileSystemEntry,
  prefix: string,
  out: Picked[],
): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File | null>((resolve) => {
      (entry as FileSystemFileEntry).file(
        (result) => resolve(result),
        () => resolve(null),
      );
    });
    if (file) {
      out.push({ file, path: prefix ? `${prefix}/${file.name}` : "" });
    }
    return;
  }

  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const children: FileSystemEntry[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(
        (result) => resolve(result),
        (error) => reject(error),
      );
    }).catch(() => [] as FileSystemEntry[]);
    if (batch.length === 0) break;
    children.push(...batch);
  }

  const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
  for (const child of children) {
    await walkEntry(child, nextPrefix, out);
  }
}

async function filesFromDataTransfer(transfer: DataTransfer): Promise<Picked[]> {
  const items = Array.from(transfer.items ?? []);
  const entries = items
    .map((item) =>
      typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null,
    )
    .filter((entry): entry is FileSystemEntry => Boolean(entry));

  if (entries.length === 0) {
    return Array.from(transfer.files ?? []).map((file) => ({
      file,
      path: "",
    }));
  }

  const out: Picked[] = [];
  for (const entry of entries) {
    await walkEntry(entry, "", out);
  }
  return out;
}

export default function UploadPanel({
  targetFolderSlug,
  compact = false,
}: {
  targetFolderSlug?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [folderName, setFolderName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dirInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const effectiveName = folderName.trim() || defaultFolderName();

  const groups = useMemo(() => {
    const map = new Map<string, { count: number; bytes: number }>();
    for (const item of picked) {
      const key = targetFolderSlug ? "" : groupOf(item, effectiveName);
      const current = map.get(key) ?? { count: 0, bytes: 0 };
      map.set(key, {
        count: current.count + 1,
        bytes: current.bytes + item.file.size,
      });
    }
    return Array.from(map.entries());
  }, [picked, effectiveName, targetFolderSlug]);

  const totalBytes = useMemo(
    () => picked.reduce((sum, item) => sum + item.file.size, 0),
    [picked],
  );

  const acceptPicked = useCallback(
    (next: Picked[]) => {
      const images = next.filter((item) => item.file.type.startsWith("image/"));
      if (images.length === 0) {
        setError("To nie wyglądają na zdjęcia — wybierz pliki JPG, PNG, WEBP lub HEIC.");
        return;
      }
      if (images.length > MAX_FILES) {
        setError(`Można wgrać maksymalnie ${MAX_FILES} zdjęć na raz.`);
        return;
      }
      setError(null);
      setOutcome(null);
      previews.forEach((url) => URL.revokeObjectURL(url));
      setPicked(images.slice(0, MAX_FILES));
      setPreviews(
        images.slice(0, 8).map((item) => URL.createObjectURL(item.file)),
      );
    },
    [previews],
  );

  const onDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const result = await filesFromDataTransfer(event.dataTransfer);
      acceptPicked(result);
    },
    [acceptPicked],
  );

  const reset = useCallback(() => {
    previews.forEach((url) => URL.revokeObjectURL(url));
    setPreviews([]);
    setPicked([]);
    setOutcome(null);
    setError(null);
    setProgress(null);
  }, [previews]);

  const startUpload = useCallback(() => {
    if (picked.length === 0) return;

    const form = new FormData();
    for (const item of picked) {
      form.append("files", item.file, item.file.name);
      form.append(
        "paths",
        item.path || `${targetFolderSlug ?? effectiveName}/${item.file.name}`,
      );
    }
    if (targetFolderSlug) {
      form.append("folderSlug", targetFolderSlug);
    }

    const endpoint = targetFolderSlug
      ? `/api/folders/${targetFolderSlug}/photos`
      : "/api/upload";

    setProgress(0);
    setError(null);
    setOutcome(null);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as Outcome;
          setOutcome(parsed);
          reset();
          router.refresh();
        } catch {
          setError("Odpowiedź serwera była nieprawidłowa.");
        }
      } else {
        let message = "Nie udało się wgrać zdjęć.";
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: string };
          if (parsed.error) message = parsed.error;
        } catch {
          /* ignore */
        }
        setError(message);
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("Połączenie przerwane. Spróbuj ponownie.");
    };
    xhr.send(form);
  }, [picked, effectiveName, reset, router, targetFolderSlug]);

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        dragDepth.current -= 1;
        if (dragDepth.current <= 0) {
          dragDepth.current = 0;
          setDragging(false);
        }
      }}
      onDrop={onDrop}
      className={`rounded-[28px] border bg-white transition-all ${
        dragging
          ? "border-ink bg-hair/40 shadow-[0_18px_50px_rgba(16,16,18,0.08)]"
          : "border-hair"
      }`}
    >
      <div className="p-6 sm:p-8">
        {picked.length === 0 && !outcome ? (
          <div className="flex flex-col items-center gap-6 py-6 text-center sm:py-10">
            <div
              className={`grid h-16 w-16 place-items-center rounded-2xl border border-hair text-2xl ${
                dragging ? "bg-ink text-white" : "bg-white"
              }`}
            >
              🗂️
            </div>
            <div className="space-y-2">
              <h3 className="display-tight m-0 text-[1.7rem]">
                Przeciągnij tu cały folder
              </h3>
              <p className="m-0 max-w-md text-[0.95rem] text-muted">
                Albo wybierz pliki z dysku. Podfoldery zamienimy w osobne galerie,
                a Ty dostaniesz gotowe linki do wysłania.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => dirInputRef.current?.click()}
                className="rounded-full bg-ink px-6 py-3 text-sm text-white transition-opacity hover:opacity-80"
              >
                Wybierz folder
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full border border-hair px-6 py-3 text-sm transition-colors hover:bg-hair/50"
              >
                Wybierz zdjęcia
              </button>
            </div>
          </div>
        ) : null}

        {picked.length > 0 ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="m-0 text-xs tracking-[0.14em] text-muted uppercase">
                  Gotowe do wysłania
                </p>
                <p className="display-tight m-0 mt-1 text-[1.5rem]">
                  {picked.length} zdjęć · {formatBytes(totalBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={reset}
                className="rounded-full border border-hair px-4 py-2 text-sm text-muted transition-colors hover:bg-hair/50 hover:text-ink"
              >
                Wyczyść
              </button>
            </div>

            {previews.length > 0 ? (
              <div className="flex gap-2 overflow-x-auto pb-1 scroll-shadow">
                {previews.map((url, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={url}
                    src={url}
                    alt=""
                    className="h-20 w-20 shrink-0 rounded-xl border border-hair object-cover"
                    style={{ animationDelay: `${index * 40}ms` }}
                  />
                ))}
              </div>
            ) : null}

            {!targetFolderSlug ? (
              <div className="space-y-3">
                <label className="block text-xs tracking-[0.14em] text-muted uppercase">
                  Nazwa dla nowych folderów
                </label>
                <input
                  value={folderName}
                  onChange={(event) => setFolderName(event.target.value)}
                  placeholder={defaultFolderName()}
                  className="w-full rounded-2xl border border-hair px-4 py-3 text-[0.95rem] outline-none placeholder:text-muted/70 focus:border-ink"
                />
                {groups.length > 0 ? (
                  <ul className="m-0 grid gap-2 p-0 sm:grid-cols-2">
                    {groups.map(([name, stats]) => (
                      <li
                        key={name}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-hair/40 px-4 py-3 text-sm"
                      >
                        <span className="truncate font-medium">📁 {name}</span>
                        <span className="shrink-0 text-muted">
                          {stats.count} · {formatBytes(stats.bytes)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {progress === null ? (
              <button
                type="button"
                onClick={startUpload}
                className="w-full rounded-full bg-ink px-6 py-3.5 text-sm text-white transition-opacity hover:opacity-80"
              >
                Wyślij {picked.length} zdjęć
              </button>
            ) : (
              <div className="space-y-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-hair">
                  <div
                    className="h-full rounded-full bg-ink transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="m-0 text-sm text-muted">
                  Wysyłanie… {progress}%
                </p>
              </div>
            )}
          </div>
        ) : null}

        {outcome ? (
          <div className="space-y-4 rounded-3xl bg-hair/40 p-6">
            <div>
              <p className="display-tight m-0 text-[1.4rem]">
                Gotowe — dodano {outcome.added} zdjęć
              </p>
              <p className="m-0 mt-1 text-sm text-muted">
                Linki są już aktywne, możesz je teraz komuś wysłać.
              </p>
            </div>
            <ul className="m-0 flex flex-wrap gap-2 p-0">
              {outcome.touchedFolders.map((folder) => (
                <li key={folder.slug}>
                  <Link
                    href={`/f/${folder.slug}`}
                    className="inline-flex items-center gap-2 rounded-full border border-hair bg-white px-4 py-2 text-sm transition-colors hover:border-ink"
                  >
                    {folder.name}
                    <span className="text-muted">+{folder.added}</span>
                    <span aria-hidden>→</span>
                  </Link>
                </li>
              ))}
            </ul>
            {outcome.skipped.length > 0 ? (
              <details className="text-sm text-muted">
                <summary className="cursor-pointer">
                  Pominięto {outcome.skipped.length} plików
                </summary>
                <ul className="mt-2 space-y-1">
                  {outcome.skipped.map((item) => (
                    <li key={item.name}>
                      {item.name} — {item.reason}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p className="m-0 rounded-2xl bg-ink px-4 py-3 text-sm text-white">
            {error}
          </p>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            acceptPicked(files.map((file) => ({ file, path: relativePathOf(file) })));
            event.target.value = "";
          }}
        />
        <input
          ref={(node) => {
            dirInputRef.current = node;
            if (node) {
              node.setAttribute("webkitdirectory", "");
              node.setAttribute("directory", "");
            }
          }}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            acceptPicked(files.map((file) => ({ file, path: relativePathOf(file) })));
            event.target.value = "";
          }}
        />
      </div>

      {!compact ? (
        <p className="m-0 border-t border-hair px-6 py-4 text-xs text-muted sm:px-8">
          Formaty: JPG · PNG · WEBP · GIF · AVIF · HEIC — do 40 MB na zdjęcie, do 500
          zdjęć na raz.
        </p>
      ) : null}
    </div>
  );
}
