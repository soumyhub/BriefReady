import "server-only";

/**
 * Limits for AI requests. They live in memory, so each server instance counts on its own
 * and a restart clears them. That slows down abuse but is not an exact daily limit.
 * The free Groq plan allows 100 requests a day for each of our two models.
 */
const PER_VISITOR = 10, WINDOW_MS = 10 * 60_000, PER_DAY = 180;
const visits = new Map<string, number[]>();
let day = "", today = 0;

export function overLimit(request: Request) {
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const now = Date.now(), date = new Date(now).toISOString().slice(0, 10);
  if (date !== day) { day = date; today = 0; }
  if (visits.size > 5000) visits.clear();
  const recent = (visits.get(visitor) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_VISITOR || today >= PER_DAY) return true;
  visits.set(visitor, [...recent, now]);
  today++;
  return false;
}
