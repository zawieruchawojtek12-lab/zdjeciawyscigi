import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

import { contentDisposition } from "@/lib/slug";

export function streamFile(
  filePath: string,
  options: {
    contentType: string;
    fileName: string;
    download?: boolean;
    cache?: boolean;
  },
): Response {
  const stream = Readable.toWeb(
    createReadStream(filePath),
  ) as unknown as ReadableStream<Uint8Array>;

  const headers = new Headers({
    "Content-Type": options.contentType,
    "Content-Disposition": contentDisposition(options.fileName, !options.download),
    "Cache-Control": options.cache === false
      ? "no-store"
      : "public, max-age=31536000, immutable",
  });

  return new Response(stream, { headers });
}

export function jsonResponse(data: unknown, status = 200): Response {
  return Response.json(data as Record<string, unknown>, { status });
}

export function errorResponse(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}
