import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { STATUS } from "../errors";
import { RuleError } from "../project/engine";

type ErrorCode = keyof typeof STATUS;

export class ApiError extends Error {
  constructor(readonly code: ErrorCode) { super(code); }
}

export const fail = (code: ErrorCode, message: string = code) => NextResponse.json({ error: { code, message } }, { status: STATUS[code] });

/** Runs one route. Rule and input errors become their code. Anything else is logged without client text. */
export async function answerWith(work: () => Promise<object>, status = 200) {
  try {
    return NextResponse.json(await work(), { status, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ApiError || error instanceof RuleError) return fail(error.code);
    const { name, code } = error as { name?: string; code?: string };
    console.error("Request failed:", name ?? "Error", code ?? "");
    return fail("FAILED");
  }
}

/** Text the database can store: PostgreSQL refuses the null character and broken emoji halves. */
export const words = (max: number, min = 1) => z.string().min(min).max(max).refine((s) => !s.includes("\0") && s.isWellFormed());
export const Locale = z.enum(["en", "hi", "hinglish"]).default("en");

export async function readBody<T extends z.ZodType>(request: Request, shape: T): Promise<z.infer<T>> {
  const body = shape.safeParse(await request.json().catch(() => null));
  if (!body.success) throw new ApiError("INVALID_INPUT");
  return body.data;
}

/** An id from the address. A wrong one gets the same answer as someone else's project. */
export function readId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new ApiError("NOT_ALLOWED");
  return id;
}
