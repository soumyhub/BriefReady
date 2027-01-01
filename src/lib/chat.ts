import type { Locale } from "./review/types";

export type ChatFile = { type: string; name: string; size: number };
/** One chat message. `text` is what the person typed and never changes. It can be empty when there is a file. */
export type Message = { id: string; authorId: string; name: string; text: string; file: ChatFile | null; translations: Partial<Record<Locale, string>>; createdAt: string };

/** Vercel accepts requests up to 4.5 MB */
export const MAX_FILE = 4 * 1024 * 1024;
export const ACCEPT = "image/jpeg,image/png,image/webp,audio/*";

export type Rating = { stars: number; note: string };
/** `waiting`: the other person has rated, but it is hidden until you rate too. */
export type Ratings = { mine: Rating | null; theirs: Rating | null; waiting: boolean };
