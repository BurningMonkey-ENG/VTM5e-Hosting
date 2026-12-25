/** A name for a file that every system accepts. */
export function fileName(name: string, extension: string): string {
  const safe = name.toWellFormed().replace(/[\\/:*?"<>|\0-\x1f\x7f]/g, "-").replace(/^[\s.]+|[\s.]+$/g, "");
  return `${safe || "character"}.${extension}`;
}

/** Answers a request with a file to save. Nothing between the server and the person keeps a copy. */
export function download(bytes: Uint8Array, name: string, type: string): Response {
  const plain = name.replace(/[^\x20-\x7e]|["\\%]/g, "_"); // For old browsers, which only read this one.
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (letter) => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${plain}"; filename*=UTF-8''${encoded}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
