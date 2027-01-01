import "server-only";

/**
 * Finds the real type from the first bytes. The name and type that a browser sends are only claims.
 * Anything else is refused, so nobody can store a web page or a program here.
 */
export function fileType(b: Uint8Array): string | null {
  const word = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (word(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (word(0, 4) === "RIFF") return { WEBP: "image/webp", WAVE: "audio/wav" }[word(8, 12)] ?? null;
  if (word(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && b.length > 100)) return b[1] === 0xf1 || b[1] === 0xf9 ? "audio/aac" : "audio/mpeg";
  if (word(0, 4) === "OggS") return "audio/ogg";
  if (word(0, 4) === "\x1aE\xdf\xa3") return "audio/webm";
  // M4A and phone recordings. The same container can hold HEIC or AVIF pictures, which most browsers cannot show
  if (word(4, 8) === "ftyp") return /^(M4A|mp4|iso|3gp|dash)/.test(word(8, 12)) ? "audio/mp4" : null;
  return null;
}

/** The part a player asked for, such as "bytes=0-1". Safari plays no sound without this. */
export function partOf(range: string | null, size: number): [from: number, to: number] | null {
  const [, a, z] = range?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  if (!a && !z) return null;
  const from = a ? Number(a) : Math.max(0, size - Number(z)), to = a && z ? Math.min(Number(z), size - 1) : size - 1;
  return from <= to ? [from, to] : null;
}
