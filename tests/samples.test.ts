import { expect, it } from "vitest";
import { review } from "@/lib/review";
import { SAMPLES, type SampleId } from "@/lib/samples";

const summary = (id: SampleId) => {
  const r = review(SAMPLES[id].text, SAMPLES[id].claims, "en", "sample");
  for (const p of r.points) if (p.quote) expect(SAMPLES[id].text.slice(p.quoteStart!, p.quoteEnd!)).toBe(p.quote);
  return { ...Object.fromEntries(r.points.map((p) => [p.fieldKey, p.status])), rejected: r.rejected.length };
};
it("bakery", () => expect(summary("bakery")).toMatchObject({ purpose: "confirmed", pages: "confirmed", style: "unclear", deadline: "unclear", budget: "unclear", content: "missing", features: "missing", done: "missing", rejected: 1 }));
it("hinglish", () => expect(summary("hinglish")).toMatchObject({ purpose: "confirmed", pages: "confirmed", content: "confirmed", budget: "confirmed", features: "confirmed", deadline: "unclear", rejected: 0 }));
it("clear", () => expect(summary("clear")).toMatchObject({ pages: "confirmed", deadline: "confirmed", budget: "confirmed", content: "confirmed", features: "confirmed", rejected: 0 }));
