"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import UploadPanel from "@/components/UploadPanel";

export default function FolderToolbar({
  slug,
  name,
  description,
  photoCount,
}: {
  slug: string;
  name: string;
  description: string;
  photoCount: number;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [draftDescription, setDraftDescription] = useState(description);
  const [busy, setBusy] = useState(false);

  const copyLink = async () => {
    const url = `${window.location.origin}/f/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Skopiuj link:", url);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const saveEdit = async () => {
    setBusy(true);
    try {
      await fetch(`/api/folders/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draftName.trim() || name,
          description: draftDescription.trim(),
        }),
      });
      setEditing(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const removeFolder = async () => {
    if (
      !window.confirm(
        `Usunąć folder „${name}” razem ze ${photoCount} zdjęciami? Tej operacji nie da się cofnąć.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/folders/${slug}`, { method: "DELETE" });
      if (response.ok) {
        router.push("/");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        {photoCount > 0 ? (
          <a
            href={`/api/folders/${slug}/zip`}
            className="rounded-full bg-ink px-6 py-3 text-sm text-white transition-opacity hover:opacity-80"
          >
            ⬇ Pobierz wszystko ({photoCount})
          </a>
        ) : (
          <span className="rounded-full border border-hair px-6 py-3 text-sm text-muted">
            Pobierz wszystko — brak zdjęć
          </span>
        )}

        <button
          type="button"
          onClick={copyLink}
          className="rounded-full border border-hair px-6 py-3 text-sm transition-colors hover:bg-hair/50"
        >
          {copied ? "Skopiowano ✓" : "Kopiuj link"}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowUpload((value) => !value);
            setEditing(false);
          }}
          className="rounded-full border border-hair px-6 py-3 text-sm transition-colors hover:bg-hair/50"
        >
          {showUpload ? "Zamknij dodawanie" : "Dodaj zdjęcia"}
        </button>

        <button
          type="button"
          onClick={() => {
            setEditing((value) => !value);
            setShowUpload(false);
          }}
          className="rounded-full border border-hair px-6 py-3 text-sm text-muted transition-colors hover:bg-hair/50 hover:text-ink"
        >
          {editing ? "Anuluj" : "Edytuj"}
        </button>

        <button
          type="button"
          onClick={removeFolder}
          disabled={busy}
          className="rounded-full px-4 py-3 text-sm text-muted transition-colors hover:text-ink disabled:opacity-40"
        >
          Usuń folder
        </button>
      </div>

      {showUpload ? (
        <UploadPanel targetFolderSlug={slug} compact />
      ) : null}

      {editing ? (
        <div className="space-y-3 rounded-[28px] border border-hair p-6">
          <label className="block text-xs tracking-[0.14em] text-muted uppercase">
            Nazwa folderu
          </label>
          <input
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            className="w-full rounded-2xl border border-hair px-4 py-3 outline-none focus:border-ink"
          />
          <label className="block text-xs tracking-[0.14em] text-muted uppercase">
            Opis (opcjonalnie)
          </label>
          <textarea
            value={draftDescription}
            onChange={(event) => setDraftDescription(event.target.value)}
            rows={2}
            className="w-full resize-none rounded-2xl border border-hair px-4 py-3 outline-none focus:border-ink"
          />
          <button
            type="button"
            onClick={saveEdit}
            disabled={busy}
            className="rounded-full bg-ink px-6 py-3 text-sm text-white transition-opacity hover:opacity-80 disabled:opacity-40"
          >
            {busy ? "Zapisuję…" : "Zapisz zmiany"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
