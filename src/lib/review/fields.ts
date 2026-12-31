import type { FieldKey, Point, Status } from "./types";

/** The fixed checklist. "windows" are the seven details drawn on the palace. */
export const WINDOWS = ["pages", "style", "deadline", "budget", "content", "features", "done"] as const satisfies readonly FieldKey[];
export const CHECKLIST = [...WINDOWS, "purpose", "domain", "changes"] as const satisfies readonly FieldKey[];
export const MUST_KNOW: ReadonlySet<FieldKey> = new Set(["purpose", "pages", "features", "content", "deadline", "budget", "done"]);
/** Fields that can hold only one value, so two different values are a contradiction. */
export const SINGLE_VALUE: ReadonlySet<FieldKey> = new Set(["pages", "deadline", "budget"]);

/** One status for a window. Several points in one field are only as clear as the least clear one. */
export function fieldStatus(points: Point[], key: FieldKey): Status {
  const rows = points.filter((p) => p.fieldKey === key);
  return rows.some((p) => p.status === "unclear") ? "unclear" : rows.some((p) => p.status === "missing") || !rows.length ? "missing" : "confirmed";
}
