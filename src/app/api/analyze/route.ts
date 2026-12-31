import { NextResponse } from "next/server";
import { z } from "zod";
import { AiBusy, AiUnavailable, findDetails } from "@/lib/ai/find";
import { MAX_LENGTH, review } from "@/lib/review";

export const maxDuration = 60;

const Body = z.object({ text: z.string(), locale: z.enum(["en", "hi", "hinglish"]).default("en") });
const fail = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status });

/**
 * Limits for the public demo. They live in memory, so each server instance counts on its own
 * and a restart clears them. That slows down abuse but is not an exact daily limit.
 * The free Groq plan allows 100 requests a day for each of our two models.
 */
const PER_VISITOR = 10, WINDOW_MS = 10 * 60_000, PER_DAY = 180;
const visits = new Map<string, number[]>();
let day = "", today = 0;

function overLimit(visitor: string) {
  const now = Date.now(), date = new Date(now).toISOString().slice(0, 10);
  if (date !== day) { day = date; today = 0; }
  if (visits.size > 5000) visits.clear();
  const recent = (visits.get(visitor) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_VISITOR || today >= PER_DAY) return true;
  visits.set(visitor, [...recent, now]);
  today++;
  return false;
}

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success || !body.data.text.trim()) return fail("EMPTY_TEXT", "Paste a message first.", 400);
  const { text, locale } = body.data;
  if (text.length > MAX_LENGTH) return fail("TOO_LONG", "This is over 4,000 characters.", 400);
  if (overLimit(request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local")) return fail("TOO_MANY_REQUESTS", "Too many checks right now.", 429);
  try {
    return NextResponse.json(review(text, await findDetails(text, locale), locale, "live"));
  } catch (error) {
    if (error instanceof AiBusy) return fail("TOO_MANY_REQUESTS", "Too many checks right now.", 429);
    if (!(error instanceof AiUnavailable)) throw error;
    // The cause can hold provider details but never the client's message
    console.error("AI unavailable:", error.message, error.cause instanceof Error ? error.cause.name : "");
    return fail("AI_UNAVAILABLE", "The AI did not respond.", 503);
  }
}
