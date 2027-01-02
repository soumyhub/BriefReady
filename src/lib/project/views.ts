import type { Point } from "../review/types";
import { hideContacts, isPrivate, type Person, type Project } from "./engine";

/** What each reader may see. These run on the server, before anything is sent. */
export type Summary = Pick<Project, "id" | "title" | "status" | "sample" | "points">;
export type OpenPost = Pick<Project, "id" | "title" | "publicText" | "sample" | "createdAt" | "points"> & { open: boolean };

/** A point without its proof. */
const outline = (p: Point, value = p.value): Point =>
  ({ id: p.id, fieldKey: p.fieldKey, value, status: p.status, quote: null, quoteStart: null, quoteEnd: null, source: null, reason: null, readings: [] });

export const summary = ({ id, title, status, sample, points }: Project): Summary => ({ id, title, status, sample, points: points.filter((p) => p.fieldKey !== "other" || p.value).map((p) => outline(p)) });

/** A post for people who have not claimed it: no original text, no client, no quotes, and contact details hidden everywhere. */
export const openPost = (p: Project): OpenPost => ({
  id: p.id, title: hideContacts(p.title), publicText: p.publicText, sample: p.sample, createdAt: p.createdAt, open: p.status === "open",
  points: p.points.map((x) => outline(x, x.value && hideContacts(x.value))),
});

/** Draft questions belong to the developer until they are sent. */
export const forReader = (p: Project, reader: Person): Project =>
  ({ ...p, points: p.points.filter((x) => !isPrivate(p, x)), questions: reader.role === "client" ? p.questions.filter((q) => q.status !== "draft") : p.questions });
