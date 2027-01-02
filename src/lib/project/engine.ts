import { MUST_KNOW } from "../review/fields";
import { applyAnswer, developerEdit } from "../review/merge";
import { buildQuestions } from "../review/questions";
import type { Locale, Point, Question, Rejected, ReviewResult } from "../review/types";

/**
 * All project rules in one place, with no database and no browser code, so the same
 * functions can run in the browser demo and in the server routes.
 */
export type Role = "client" | "developer";
export type Person = { id: string; name: string; role: Role };
export type ProjectStatus = "requested" | "open" | "in_review" | "waiting_for_client" | "ready" | "approved";
export type ProjectQuestion = Question & { status: "draft" | "sent" | "answered" };
export type Reply = { id: string; questionId: string | null; question: string; authorId: string; text: string; createdAt: string };
export type Approval = { userId: string; role: Role; version: number; createdAt: string };
export type HistoryAction = "created" | "claimed" | "edited" | "answered" | "sent" | "approved";
export type HistoryRow = {
  id: string; actorId: string; actorName: string; actorRole: Role; action: HistoryAction;
  fieldKey?: Point["fieldKey"]; before?: Pick<Point, "value" | "status">; after?: Pick<Point, "value" | "status">; proof?: string; count?: number; createdAt: string;
};
export type Project = {
  id: string; title: string; client: Person; developer: Person | null;
  readonly originalText: string; publicText: string; visibility: "direct" | "open"; status: ProjectStatus; version: number;
  points: Point[]; rejected: Rejected[]; questions: ProjectQuestion[]; replies: Reply[]; approvals: Approval[]; history: HistoryRow[];
  sample: boolean; createdAt: string;
};

export type ErrorCode = "NOT_ALLOWED" | "ALREADY_CLAIMED" | "VERSION_CHANGED" | "NOT_READY";
export class RuleError extends Error {
  constructor(readonly code: ErrorCode) { super(code); }
}

const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();

/** Hides emails, phone numbers and links, for people who have not claimed the post. */
export function hideContacts(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g, "•••")
    .replace(/(?:https?:\/\/|www\.)\S+/gi, "•••")
    .replace(/\b[\w-]+\.(?:com|in|org|net|io|co|me|shop|store|site|online|website|dev|app|xyz|info|biz|tech|ai)\b(?:\/\S*)?/gi, "•••")
    .replace(/(?<![\w@])@[A-Za-z][\w.]{2,}/g, "•••")
    .replace(/[\d०-९][\d०-९\s().-]{7,}[\d०-९]/g, (m) => (m.replace(/[^\d०-९]/g, "").length >= 9 ? "•••" : m));
}

const row = (actor: Person, action: HistoryAction, extra: Partial<HistoryRow> = {}): HistoryRow =>
  ({ id: uid(), actorId: actor.id, actorName: actor.name, actorRole: actor.role, action, createdAt: now(), ...extra });
const snap = (p: Point) => ({ value: p.value, status: p.status });

export const isReady = (points: Point[]) => points.length > 0 && !points.some((p) => MUST_KNOW.has(p.fieldKey) && p.status !== "confirmed");
export const approvedBy = (p: Project, role: Role) => p.approvals.some((a) => a.role === role && a.version === p.version);

function status(p: Project): ProjectStatus {
  if (p.visibility === "open" && !p.developer) return "open";
  if (approvedBy(p, "client") && approvedBy(p, "developer")) return "approved";
  if (isReady(p.points)) return "ready";
  if (p.questions.some((q) => q.status === "sent")) return "waiting_for_client";
  return p.status === "requested" && p.history.length === 1 ? "requested" : "in_review";
}

/**
 * A developer's own question gets its own point in the brief, under "Other". Its id starts with "own-".
 * It is never a must-know detail, so it does not block approval.
 */
const OWN = "own-";
export const MAX_OWN = 10;
export const isOwn = (x: { pointId: string }) => x.pointId.startsWith(OWN);
/** A removed draft stays out of the list until someone brings it back. Priority 0 marks it. */
export const isRemoved = (q: ProjectQuestion) => q.status === "draft" && q.priority === 0;
/** The developer's own question behind a point. The brief shows it as the name of the detail. */
export const ownQuestion = (p: Project, pointId: string) => pointId.startsWith(OWN) ? p.questions.find((q) => q.pointId === pointId && q.kind !== "confirm" && q.text) : undefined;
/** An own question that was never sent is private, so its empty point is not part of the brief yet. */
export const isPrivate = (p: Project, x: Point) => x.id.startsWith(OWN) && !x.replyId && !x.value && !p.questions.some((q) => q.pointId === x.id && q.status !== "draft");

/** The next draft for an own question: the same words again, or "Is this correct?" after the developer wrote the answer. */
function ownDrafts(p: Project, asked: Set<string>, locale: Locale): ProjectQuestion[] {
  return p.points.filter((x) => x.id.startsWith(OWN) && x.status !== "confirmed" && !asked.has(x.id)).flatMap((x) => {
    const draft = p.questions.find((q) => q.pointId === x.id && q.status === "draft"), first = ownQuestion(p, x.id);
    const next = draft ?? (x.reason === "developer_edit" || !first ? x.value ? buildQuestions([x], locale)[0] : undefined : first);
    return next ? [{ ...next, id: draft?.id ?? uid(), status: "draft" as const }] : [];
  });
}

/** Keeps asked questions, and writes new drafts for points that still need an answer. */
function refreshQuestions(p: Project, locale: Locale): ProjectQuestion[] {
  const kept = p.questions.filter((q) => q.status !== "draft" && p.points.some((x) => x.id === q.pointId && (q.status === "answered" || x.status !== "confirmed")));
  const asked = new Set(kept.filter((q) => q.status === "sent").map((q) => q.pointId));
  const edited = new Map(p.questions.filter((q) => q.status === "draft").map((q) => [q.pointId + q.kind, q]));
  const drafts = buildQuestions(p.points.filter((x) => !x.id.startsWith(OWN)), locale)
    .filter((q) => !asked.has(q.pointId))
    .map((q) => ({ ...(edited.get(q.pointId + q.kind) ?? { ...q, id: uid() }), status: "draft" as const }));
  return [...kept, ...drafts, ...ownDrafts(p, asked, locale)];
}

/** Every change to a point raises the version, so earlier approvals stop counting. */
function changed(p: Project, points: Point[], locale: Locale, rows: HistoryRow[]): Project {
  const next = { ...p, points, version: p.version + 1, history: [...p.history, ...rows] };
  next.questions = refreshQuestions(next, locale);
  return { ...next, status: status(next) };
}

function member(p: Project, actor: Person) {
  if (actor.id !== p.client.id && actor.id !== p.developer?.id) throw new RuleError("NOT_ALLOWED");
}

export function createProject(input: { title: string; text: string; client: Person; developer: Person | null; result: ReviewResult; locale: Locale }): Project {
  const { title, text, client, developer, result, locale } = input;
  if (client.role !== "client") throw new RuleError("NOT_ALLOWED");
  const p: Project = {
    id: uid(), title, client, developer, originalText: text, publicText: hideContacts(text), visibility: developer ? "direct" : "open",
    status: developer ? "requested" : "open", version: 1, points: result.points, rejected: result.rejected, questions: [], replies: [], approvals: [],
    history: [row(client, "created")], sample: result.mode === "sample", createdAt: now(),
  };
  return { ...p, questions: refreshQuestions(p, locale) };
}

export function claim(p: Project, actor: Person): Project {
  if (actor.role !== "developer") throw new RuleError("NOT_ALLOWED");
  if (p.developer || p.visibility !== "open") throw new RuleError("ALREADY_CLAIMED");
  const next = { ...p, developer: actor, status: "in_review" as const, history: [...p.history, row(actor, "claimed")] };
  return { ...next, status: status(next) };
}

export function editPoint(p: Project, actor: Person, pointId: string, value: string, locale: Locale): Project {
  member(p, actor);
  const before = p.points.find((x) => x.id === pointId);
  if (!before || value.trim() === (before.value ?? "")) return p;
  if (actor.role === "client" && value.trim()) {
    // What the client types is a reply, and goes through the same checks
    const question: Question = { id: uid(), pointId, fieldKey: before.fieldKey, kind: "open", text: ownQuestion(p, pointId)?.text ?? "", options: [], priority: 1 };
    return answer({ ...p, questions: [...p.questions.filter((q) => q.pointId !== pointId), { ...question, status: "sent" }] }, actor, question.id, value, locale);
  }
  const after = developerEdit(before, value);
  const open = p.questions.filter((q) => q.pointId !== pointId || q.status === "answered");
  return changed({ ...p, questions: open }, p.points.map((x) => (x.id === pointId ? after : x)), locale, [row(actor, "edited", { fieldKey: before.fieldKey, before: snap(before), after: snap(after) })]);
}

export function sendQuestions(p: Project, actor: Person, questions: { id: string; text: string }[]): Project {
  member(p, actor);
  if (actor.role !== "developer") throw new RuleError("NOT_ALLOWED");
  const texts = new Map(questions.filter((q) => q.text.trim()).map((q) => [q.id, q.text.trim()]));
  const chosen = p.questions.filter((q) => q.status === "draft" && !isRemoved(q) && texts.has(q.id)), count = chosen.length;
  if (!count) return p;
  // A new own question adds a line to the brief, so both sides approve again
  const grows = chosen.some((q) => p.points.some((x) => x.id === q.pointId && isPrivate(p, x)));
  const next = { ...p, version: p.version + (grows ? 1 : 0), questions: p.questions.map((q) => (chosen.includes(q) ? { ...q, text: texts.get(q.id)!, status: "sent" as const } : q)), history: [...p.history, row(actor, "sent", { count })] };
  return { ...next, status: status(next) };
}

/** The developer writes a question of their own, with or without choices. Nobody else sees it until it is sent. */
export function addQuestion(p: Project, actor: Person, text: string, options: string[]): Project {
  member(p, actor);
  if (actor.role !== "developer" || p.points.filter((x) => x.id.startsWith(OWN)).length >= MAX_OWN) throw new RuleError("NOT_ALLOWED");
  const pointId = OWN + uid();
  const point: Point = { id: pointId, fieldKey: "other", value: null, status: "missing", quote: null, quoteStart: null, quoteEnd: null, source: null, reason: "not_mentioned", readings: [] };
  return { ...p, points: [...p.points, point], questions: [...p.questions, { id: uid(), pointId, fieldKey: "other", kind: "open", text: text.trim(), options, priority: 9, status: "draft" }] };
}

/** Takes an unanswered question out of the list, also after it was sent, or brings it back. An answered question is proof, so it stays. */
export function removeQuestion(p: Project, actor: Person, questionId: string, removed: boolean): Project {
  member(p, actor);
  if (actor.role !== "developer") throw new RuleError("NOT_ALLOWED");
  const q = p.questions.find((x) => x.id === questionId && x.status !== "answered");
  if (!q || (!removed && !isRemoved(q))) return p;
  const unanswered = isOwn(q) && !p.points.some((x) => x.id === q.pointId && (x.value || x.replyId));
  const next: Project = removed && unanswered
    ? { ...p, points: p.points.filter((x) => x.id !== q.pointId), questions: p.questions.filter((x) => x !== q), version: p.version + (q.status === "sent" ? 1 : 0) }
    : { ...p, questions: p.questions.map((x) => (x === q ? { ...x, status: "draft" as const, priority: removed ? 0 : 9 } : x)) };
  return { ...next, status: status(next) };
}

export function answer(p: Project, actor: Person, questionId: string, text: string, locale: Locale): Project {
  if (actor.id !== p.client.id) throw new RuleError("NOT_ALLOWED");
  const q = p.questions.find((x) => x.id === questionId && x.status === "sent");
  const before = q && p.points.find((x) => x.id === q.pointId);
  if (!q || !before || !text.trim()) return p;
  const reply: Reply = { id: uid(), questionId, question: q.text, authorId: actor.id, text, createdAt: now() };
  const points = applyAnswer(p.points, q, text, reply.id);
  const after = points.find((x) => x.id === before.id)!;
  const next = { ...p, replies: [...p.replies, reply], questions: p.questions.map((x) => (x.id === questionId ? { ...x, status: "answered" as const } : x)) };
  return changed(next, points, locale, [row(actor, "answered", { fieldKey: before.fieldKey, before: snap(before), after: snap(after), proof: text })]);
}

export function approve(p: Project, actor: Person, version: number): Project {
  member(p, actor);
  if (version !== p.version) throw new RuleError("VERSION_CHANGED");
  if (!isReady(p.points)) throw new RuleError("NOT_READY");
  if (approvedBy(p, actor.role)) return p;
  const next = { ...p, approvals: [...p.approvals, { userId: actor.id, role: actor.role, version, createdAt: now() }], history: [...p.history, row(actor, "approved")] };
  return { ...next, status: status(next) };
}
