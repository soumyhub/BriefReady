import { NextResponse } from "next/server";
import { z } from "zod";
import { MONEY, type Money, type Rates } from "@/lib/money";
import { fail } from "@/lib/server/http";

/** Free daily rates from Frankfurter. No key, and we send nothing about the visitor or the project. */
const SOURCE = `https://api.frankfurter.dev/v2/rates?base=USD&quotes=${MONEY.filter((c) => c !== "USD").join(",")}`;
const Reply = z.array(z.object({ date: z.iso.date(), quote: z.string(), rate: z.number().positive() }));

export async function GET() {
  try {
    const response = await fetch(SOURCE, { next: { revalidate: 6 * 3600 }, signal: AbortSignal.timeout(8000) });
    const rows = Reply.parse(await response.json());
    const perUsd = { USD: 1, ...Object.fromEntries(rows.map((r) => [r.quote, r.rate])) } as Record<Money, number>;
    if (!MONEY.every((c) => perUsd[c])) throw new Error("A rate is missing");
    const rates: Rates = { date: rows.map((r) => r.date).sort()[0], perUsd };
    return NextResponse.json(rates, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    console.error("Rates unavailable:", (error as Error).name);
    return fail("FAILED");
  }
}
