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

/** Keeps asked questions, and writes new drafts for points that still need an answer. */
function refreshQuestions(p: Project, locale: Locale): ProjectQuestion[] {
  const kept = p.questions.filter((q) => q.status !== "draft" && p.points.some((x) => x.id === q.pointId && (q.status === "answered" || x.status !== "confirmed")));
  const asked = new Set(kept.filter((q) => q.status === "sent").map((q) => q.pointId));
  const edited = new Map(p.questions.filter((q) => q.status === "draft").map((q) => [q.pointId + q.kind, q]));
  const drafts = buildQuestions(p.points, locale)
    .filter((q) => !asked.has(q.pointId))
    .map((q) => ({ ...(edited.get(q.pointId + q.kind) ?? { ...q, id: uid() }), status: "draft" as const }));
  return [...kept, ...drafts];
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
    const question: Question = { id: uid(), pointId, fieldKey: before.fieldKey, kind: "open", text: "", options: [], priority: 1 };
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
  const count = p.questions.filter((q) => q.status === "draft" && texts.has(q.id)).length;
  if (!count) return p;
  const next = { ...p, questions: p.questions.map((q) => (q.status === "draft" && texts.has(q.id) ? { ...q, text: texts.get(q.id)!, status: "sent" as const } : q)), history: [...p.history, row(actor, "sent", { count })] };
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
