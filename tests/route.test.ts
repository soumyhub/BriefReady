import { beforeEach, expect, it, vi } from "vitest";

const generate = vi.fn();
vi.stubGlobal("fetch", generate);
vi.mock("server-only", () => ({}));

let POST: (r: Request) => Promise<Response>;
beforeEach(async () => {
  vi.resetModules();
  generate.mockReset();
  process.env.AI_API_KEY = "test";
  vi.spyOn(console, "error").mockImplementation(() => {});
  ({ POST } = await import("@/app/api/analyze/route"));
});
const send = async (text: unknown, ip = "1") => {
  const r = await POST(new Request("http://x/api/analyze", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ text, locale: "en" }) }));
  return { status: r.status, data: await r.json() };
};
const reply = (content: string) => Response.json({ choices: [{ message: { content } }] });
const says = (points: object[]) => reply(JSON.stringify({ points: points.map((p) => ({ readings: [], ...p })) }));
const full = () => Response.json({ error: { code: "rate_limit_exceeded" } }, { status: 429 });
const modelOf = (call: number) => JSON.parse(generate.mock.calls[call][1].body).model;

it("checks the AI's claims on the server", async () => {
  generate.mockImplementation(async () => says([{ fieldKey: "pages", value: "5 pages", quote: "5 pages" }, { fieldKey: "features", value: "Payments", quote: "accept payments" }]));
  const { status, data } = await send("I need 5 pages");
  expect(status).toBe(200);
  expect(data).toMatchObject({ mode: "live", rejected: [{ quote: "accept payments" }] });
  expect(data.points[0]).toMatchObject({ fieldKey: "pages", status: "confirmed" });
});
it("ignores a status the AI tries to add", async () => {
  generate.mockImplementation(async () => says([{ fieldKey: "style", value: "modern", quote: "modern", status: "confirmed" }]));
  expect((await send("a modern site")).data.points[0].status).toBe("unclear");
});
it("keeps the good details when one is broken", async () => {
  generate.mockImplementation(async () => Response.json({ error: { code: "json_validate_failed", failed_generation: JSON.stringify({ points: [{ fieldKey: "pages", value: "5 pages", quote: "5 pages" }, { fieldKey: "nonsense" }] }) } }, { status: 400 }));
  expect((await send("I need 5 pages")).data.points[0]).toMatchObject({ fieldKey: "pages", status: "confirmed" });
});
it("retries once after a broken reply, then gives up", async () => {
  generate.mockResolvedValueOnce(reply("not json")).mockResolvedValueOnce(says([]));
  expect((await send("hello")).status).toBe(200);
  generate.mockReset().mockImplementation(async () => reply("{}"));
  expect((await send("hello")).data.error.code).toBe("AI_UNAVAILABLE");
  expect(generate).toHaveBeenCalledTimes(2);
});
it("rejects empty and long text without calling the AI", async () => {
  expect((await send("  ")).data.error.code).toBe("EMPTY_TEXT");
  expect((await send(5)).data.error.code).toBe("EMPTY_TEXT");
  expect((await send("a".repeat(4001))).data.error.code).toBe("TOO_LONG");
  expect(generate).not.toHaveBeenCalled();
});
it("limits one visitor, not the others", async () => {
  generate.mockImplementation(async () => says([]));
  for (let i = 0; i < 10; i++) expect((await send("hi")).status).toBe(200);
  expect((await send("hi")).status).toBe(429);
  expect((await send("hi", "2")).status).toBe(200);
});
it("never writes the client's message to the log", async () => {
  generate.mockRejectedValue(new Error("bad: secret bakery"));
  expect((await send("secret bakery")).status).toBe(503);
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret bakery");
});
it("uses the second model when the first is at its limit", async () => {
  generate.mockResolvedValueOnce(full()).mockResolvedValueOnce(says([]));
  expect((await send("hello")).status).toBe(200);
  expect(modelOf(0)).not.toBe(modelOf(1));
  generate.mockReset().mockImplementation(async () => full());
  expect((await send("hello")).data.error.code).toBe("TOO_MANY_REQUESTS");
});
it("does not retry a wrong key", async () => {
  generate.mockImplementation(async () => Response.json({ error: { code: "invalid_api_key" } }, { status: 401 }));
  expect((await send("hello")).data.error.code).toBe("AI_UNAVAILABLE");
  expect(generate).toHaveBeenCalledTimes(1);
});
