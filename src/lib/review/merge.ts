import { whyUnclear } from "./check";
import { currencies, numbers } from "./facts";
import { fold, words } from "./text";
import type { Point, Question } from "./types";
import { isNoAnswer } from "./wording";

const YES = new Set("yes yeah yep ok okay correct right sure haan han haa ha ji sahi theek हाँ हां जी सही ठीक".split(" ").map((w) => fold(w).text));
const NO = new Set("no nope nahi nahin galat wrong नहीं गलत ग़लत".split(" ").map((w) => fold(w).text));
const FILLER = new Set("please that is it's its this hai है the one".split(" ").map((w) => fold(w).text));

const only = (answer: string, set: Set<string>) => {
  const w = words(answer).filter((x) => !FILLER.has(x));
  return w.length > 0 && w.every((x) => set.has(x));
};

/** The option the client picked, when the answer clearly points to exactly one. */
function picked(answer: string, options: string[]) {
  const a = fold(answer).text.trim();
  const exact = options.find((o) => fold(o).text.trim() === a);
  if (exact) return exact;
  const said = new Set(words(answer));
  const hits = options.filter((o) => {
    const others = new Set(options.filter((x) => x !== o).flatMap(words));
    const first = words(o).find((w) => !others.has(w));
    return first !== undefined && said.has(first);
  });
  return hits.length === 1 ? hits[0] : undefined;
}

/**
 * Reply Merge. The proof is the question and the client's answer together.
 * The client's words are stored unchanged as the quote.
 */
export function mergeReply(point: Point, question: Question, answer: string, replyId: string): Point {
  const base = { ...point, quote: answer, quoteStart: 0, quoteEnd: answer.length, source: "reply" as const, replyId };
  const ok = (value: string): Point => ({ ...base, value, status: "confirmed", reason: null, readings: [] });
  const again = (reason: Point["reason"], value = point.value): Point => ({ ...base, value, status: "unclear", reason });

  if (!answer.trim() || isNoAnswer(answer)) return again("no_clear_answer");

  if (question.options.length) {
    const choice = picked(answer, question.options);
    if (choice) return ok(choice);
  }
  if (only(answer, YES)) return question.kind === "confirm" && point.value ? ok(point.value) : again("no_clear_answer");
  if (only(answer, NO)) {
    // "No" answers only questions that are really yes-or-no
    return question.kind === "open" && point.fieldKey === "domain" ? ok(answer.trim()) : again("no_clear_answer");
  }
  if (question.kind === "currency" && currencies(answer).size && !numbers(answer).size && point.quote) {
    const [amount] = numbers(point.quote);
    return ok(`${amount} ${answer.trim()}`);
  }
  const value = answer.trim();
  const reason = whyUnclear(point.fieldKey, value, value);
  return reason ? again(reason, value) : ok(value);
}

/** Applies one answer to all points. Picking a side of a contradiction removes the other side. */
export function applyAnswer(points: Point[], question: Question, answer: string, replyId: string): Point[] {
  const target = points.find((p) => p.id === question.pointId);
  if (!target) return points;
  const merged = mergeReply(target, question, answer, replyId);
  return points
    .filter((p) => !(merged.status === "confirmed" && question.kind === "contradiction" && p.id !== target.id && p.fieldKey === target.fieldKey && p.reason === "contradiction"))
    .map((p) => (p.id === target.id ? merged : p));
}

/** A developer's edit never creates a Confirmed point. The client has to agree first. */
export function developerEdit(point: Point, value: string): Point {
  const v = value.trim();
  if (!v) return { ...point, value: null, status: "missing", reason: "not_mentioned", quote: null, quoteStart: null, quoteEnd: null, source: null, replyId: undefined, readings: [] };
  return { ...point, value: v, status: "unclear", reason: "developer_edit", readings: [] };
}
