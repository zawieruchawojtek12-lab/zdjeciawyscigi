const PL_MAP: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
};

/** Transliterates Polish diacritics and returns a URL friendly slug. */
export function slugify(input: string): string {
  const normalized = input
    .toLowerCase()
    .split("")
    .map((char) => PL_MAP[char] ?? char)
    .join("");

  const slug = normalized
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return slug.length > 0 ? slug : "folder";
}

/** Keeps only safe characters for a downloaded zip entry name. */
export function safeFileName(input: string): string {
  const base = input.replace(/[/\\]/g, "_").replace(/[\u0000-\u001f]/g, "");
  return base.trim().length > 0 ? base.trim().slice(0, 180) : "zdjecie";
}

export function uniqueSlug(base: string, taken: Set<string>): string {
  const root = slugify(base);
  if (!taken.has(root)) {
    taken.add(root);
    return root;
  }
  let counter = 2;
  while (taken.has(`${root}-${counter}`)) {
    counter += 1;
    if (counter > 500) {
      const random = Math.random().toString(36).slice(2, 6);
      const fallback = `${root}-${random}`;
      taken.add(fallback);
      return fallback;
    }
  }
  const next = `${root}-${counter}`;
  taken.add(next);
  return next;
}

/** RFC 5987 encoded Content-Disposition filename. */
export function contentDisposition(name: string, inline = false): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const utf8 = encodeURIComponent(name).replace(/['()]/g, escape);
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** exponent;
  return `${value >= 10 || exponent === 0 ? Math.round(value) : value.toFixed(1)} ${units[exponent]}`;
}

export function formatPolishDate(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
}

export function plural(count: number, one: string, few: string, many: string) {
  if (count === 1) return `${count} ${one}`;
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} ${few}`;
  }
  return `${count} ${many}`;
}
