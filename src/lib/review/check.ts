import { CHECKLIST, SINGLE_VALUE } from "./fields";
import { currencies, factsMatch, hasNumericDate, isNegative, months, numbers, sharesMeaning } from "./facts";
import { findQuote, fold } from "./text";
import type { Claim, FieldKey, Locale, Point, Reason, Rejected } from "./types";
import { defaultReadings, findLooseDate, findLooseStyle, findOpenEnded, isNotSure, isOpenEnded, isRelativeDate, leftOut, vagueWord } from "./wording";

/** Checks 2 and 3: do the facts match, and is the wording clear? Null means everything passed. */
export function whyUnclear(fieldKey: FieldKey, value: string, proof: string): Reason | null {
  const both = `${proof}\n${value}`;
  if (!factsMatch(value, proof)) return "facts_do_not_match";
  if (isNegative(value) !== isNegative(proof)) return "negation_differs";
  if (isNotSure(both)) return "not_sure";
  // "a modern website for my bakery" is vague about style, but clear about the purpose
  if (vagueWord(fieldKey === "style" || fieldKey === "deadline" ? both : value)) return "vague_word";
  if (isOpenEnded(both)) return "open_ended";
  if (fieldKey === "deadline") {
    if (isRelativeDate(both)) return "relative_date";
    if (!hasNumericDate(proof) && !(months(proof).size && numbers(proof).size)) return "exact_date";
  }
  if (fieldKey === "budget") {
    if (!numbers(proof).size) return "needs_number";
    if (!currencies(proof).size) return "no_currency";
  }
  if (fieldKey === "pages" && !numbers(proof).size && (proof.match(/,/g)?.length ?? 0) < 2) return "needs_number";
  if (!sharesMeaning(value, proof)) return "meaning_not_proven";
  return null;
}

const PAGE_COUNT = /(\d+|[\p{L}\p{M}]+)[\s-]+(?:pages?|panne|पेज|पन्ने)(?![\p{L}\p{M}])/gu;

/** Turns AI claims into points. This is the only place where "confirmed" can be given to the original message. */
export function checkClaims(original: string, claims: Claim[], locale: Locale): { points: Point[]; rejected: Rejected[] } {
  const rejected: Rejected[] = [];
  const points: Point[] = [];
  const add = (p: Omit<Point, "id">) => points.push({ id: `p${points.length + 1}`, ...p });

  for (const claim of claims) {
    const value = claim.value.trim().replace(/[.।]+$/, "");
    const place = value ? findQuote(original, claim.quote) : null;
    if (!place) {
      rejected.push({ fieldKey: claim.fieldKey, label: value, quote: claim.quote, reason: "quote_not_found" });
      continue;
    }
    // The full stop belongs to the sentence, not to the proof
    while (place.end > place.start + 1 && /[.,;:!?।\s]/.test(original[place.end - 1])) place.end--;
    const quote = original.slice(place.start, place.end);
    // "gym website" says what the site is for. It is not also a style.
    if (claim.fieldKey === "style" && claims.some((c) => c.fieldKey === "purpose" && fold(c.quote).text === fold(claim.quote).text)) continue;
    const same = (p: Point) => p.fieldKey === claim.fieldKey && (p.quoteStart === place.start || fold(p.value!).text === fold(value).text);
    if (points.some(same)) continue;
    const reason = whyUnclear(claim.fieldKey, value, quote) ?? leftOut(original, place.start, place.end, value);
    add({
      fieldKey: claim.fieldKey, value, status: reason ? "unclear" : "confirmed", quote, quoteStart: place.start, quoteEnd: place.end, source: "original", reason,
      readings: reason === "vague_word" && claim.fieldKey === "style" ? (defaultReadings(quote, locale).length ? defaultReadings(quote, locale) : claim.readings?.length === 2 ? claim.readings : []) : [],
    });
  }

  // The client may give two page counts even if the AI noticed only one of them
  if (points.some((p) => p.fieldKey === "pages")) {
    for (const m of original.matchAll(PAGE_COUNT)) {
      const [n] = numbers(m[1]);
      const known = points.filter((p) => p.fieldKey === "pages").some((p) => numbers(p.quote!).has(n));
      if (n !== undefined && !known) {
        add({ fieldKey: "pages", value: m[0], status: "unclear", quote: m[0], quoteStart: m.index, quoteEnd: m.index + m[0].length, source: "original", reason: "contradiction", readings: [] });
      }
    }
  }

  // Loose words the AI can miss. Finding them here only ever adds a question, never a Confirmed point.
  const spots = [["deadline", findLooseDate], ["style", findLooseStyle]] as const;
  for (const [fieldKey, find] of spots) {
    const spot = points.some((p) => p.fieldKey === fieldKey) ? null : find(original);
    if (!spot) continue;
    const quote = original.slice(spot.start, spot.end);
    add({
      fieldKey, value: quote, status: "unclear", quote, quoteStart: spot.start, quoteEnd: spot.end, source: "original",
      reason: fieldKey === "deadline" && isRelativeDate(quote) ? "relative_date" : "vague_word", readings: fieldKey === "style" ? defaultReadings(quote, locale) : [],
    });
  }

  // Check 4: two different values for a field that can have only one
  for (const key of SINGLE_VALUE) {
    const rows = points.filter((p) => p.fieldKey === key && numbers(p.value!).size);
    if (new Set(rows.map((p) => [...numbers(p.value!)].sort().join())).size > 1) {
      for (const p of rows) { p.status = "unclear"; p.reason = "contradiction"; }
    }
  }

  // "etc." hides more features, so it becomes its own question
  const more = points.length ? findOpenEnded(original) : null;
  if (more && !points.some((p) => p.reason === "open_ended")) {
    const quote = original.slice(more.start, more.end);
    add({ fieldKey: "features", value: quote, status: "unclear", quote, quoteStart: more.start, quoteEnd: more.end, source: "original", reason: "open_ended", readings: [] });
  }

  if (points.length) {
    for (const key of CHECKLIST) {
      if (!points.some((p) => p.fieldKey === key)) {
        add({ fieldKey: key, value: null, status: "missing", quote: null, quoteStart: null, quoteEnd: null, source: null, reason: "not_mentioned", readings: [] });
      }
    }
  }
  return { points, rejected };
}
