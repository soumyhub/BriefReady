export const FIELD_KEYS = [
  "pages", "style", "deadline", "budget", "content", "features", "done",
  "purpose", "domain", "changes", "other",
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export type Status = "confirmed" | "unclear" | "missing";
export type Locale = "en" | "hi" | "hinglish";

export type Reason =
  | "vague_word" | "no_currency" | "facts_do_not_match" | "negation_differs" | "not_sure"
  | "relative_date" | "exact_date" | "contradiction" | "open_ended" | "needs_number"
  | "meaning_not_proven" | "no_clear_answer" | "developer_edit" | "not_mentioned";

/** What the AI (or a prepared sample) claims. Nothing here is trusted until the checker has seen it. */
export type Claim = { fieldKey: FieldKey; value: string; quote: string; readings?: string[] };

export type Point = {
  id: string;
  fieldKey: FieldKey;
  value: string | null;
  status: Status;
  quote: string | null;
  quoteStart: number | null;
  quoteEnd: number | null;
  source: "original" | "reply" | null;
  replyId?: string;
  reason: Reason | null;
  readings: string[];
};

export type QuestionKind = "open" | "readings" | "contradiction" | "currency" | "confirm";
export type Question = {
  id: string;
  pointId: string;
  fieldKey: FieldKey;
  kind: QuestionKind;
  text: string;
  options: string[];
  priority: number;
};

export type Rejected = { fieldKey: FieldKey; label: string; quote: string; reason: "quote_not_found" };

export type ReviewResult = {
  mode: "live" | "sample";
  points: Point[];
  questions: Question[];
  rejected: Rejected[];
};
