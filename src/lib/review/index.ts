import { checkClaims } from "./check";
import { buildQuestions } from "./questions";
import type { Claim, Locale, ReviewResult } from "./types";

export const MAX_LENGTH = 4000;

export function review(original: string, claims: Claim[], locale: Locale, mode: ReviewResult["mode"]): ReviewResult {
  const { points, rejected } = checkClaims(original, claims, locale);
  return { mode, points, questions: buildQuestions(points, locale), rejected };
}
