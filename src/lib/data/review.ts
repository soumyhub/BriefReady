"use client";
import { isCode, type ErrorCode } from "../errors";
import { review } from "../review";
import { SAMPLES } from "../samples";
import type { Locale, Point, ReviewResult } from "../review/types";
import { createStore } from "./store";

/** The review on screen. It stays in this browser tab and is gone when the tab closes. */
export type Draft = { text: string; result: ReviewResult | null; points: Point[]; edits: Record<string, string> };
const empty: Draft = { text: "", result: null, points: [], edits: {} };
export const draftStore = createStore<Draft>("briefready-review", () => sessionStorage, empty);


/** Samples run the real checker here, on a prepared AI reply. Everything else goes to our server. */
export async function analyze(text: string, locale: Locale): Promise<ReviewResult | ErrorCode> {
  const sample = Object.values(SAMPLES).find((s) => s.text === text.trim());
  if (sample) return review(text, sample.claims, locale, "sample");
  const known = draftStore.read();
  if (known.result && known.text === text) return known.result;
  try {
    const response = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, locale }) });
    const data = await response.json();
    if (!response.ok) return isCode(data?.error?.code) ? data.error.code : "AI_UNAVAILABLE";
    return data.points.length ? data : "NO_DETAILS";
  } catch {
    return "AI_UNAVAILABLE";
  }
}

export const openDraft = (text: string, result: ReviewResult) => draftStore.set({ text, result, points: result.points, edits: {} });
