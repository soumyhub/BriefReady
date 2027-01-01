import "server-only";
import { findDetails } from "../ai/find";
import { AiBusy, AiUnavailable } from "../ai/groq";
import { MAX_LENGTH, review } from "../review";
import type { Locale, ReviewResult } from "../review/types";
import { SAMPLES } from "../samples";
import { ApiError } from "./http";
import { overLimit } from "./limit";

/** Checks a message from start to end. The result is never taken from the browser. */
export async function reviewText(request: Request, text: string, locale: Locale): Promise<ReviewResult> {
  if (!text.trim()) throw new ApiError("EMPTY_TEXT");
  if (text.length > MAX_LENGTH) throw new ApiError("TOO_LONG");
  const sample = Object.values(SAMPLES).find((s) => s.text === text.trim());
  if (sample) return review(text, sample.claims, locale, "sample");
  return review(text, await withAi(request, () => findDetails(text, locale)), locale, "live");
}

/** Every AI request passes here: it counts against the limits, and its errors become ours. */
export async function withAi<T>(request: Request, work: () => Promise<T>): Promise<T> {
  if (overLimit(request)) throw new ApiError("TOO_MANY_REQUESTS");
  try {
    return await work();
  } catch (error) {
    if (error instanceof AiBusy) throw new ApiError("TOO_MANY_REQUESTS");
    if (!(error instanceof AiUnavailable)) throw error;
    // The cause can hold provider details but never anyone's message
    console.error("AI unavailable:", error.message, error.cause instanceof Error ? error.cause.name : "");
    throw new ApiError("AI_UNAVAILABLE");
  }
}
