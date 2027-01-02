import { describe, expect, it } from "vitest";
import * as E from "@/lib/project/engine";
import { review } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";

const client: E.Person = { id: "c", name: "Client", role: "client" };
const dev: E.Person = { id: "d", name: "Dev", role: "developer" };
const other: E.Person = { id: "x", name: "Other", role: "developer" };
const make = (developer: E.Person | null = dev, id: keyof typeof SAMPLES = "bakery") =>
  E.createProject({ title: "Bakery", text: SAMPLES[id].text, client, developer, locale: "en", result: review(SAMPLES[id].text, SAMPLES[id].claims, "en", "live") });
const q = (p: E.Project, field: string) => p.questions.find((x) => x.fieldKey === field && x.status !== "answered")!;
const pt = (p: E.Project, field: string) => p.points.find((x) => x.fieldKey === field)!;
const code = (f: () => unknown) => { try { f(); return "none"; } catch (e) { return (e as E.RuleError).code; } };
const sendAll = (p: E.Project) => E.sendQuestions(p, dev, p.questions.map((x) => ({ id: x.id, text: x.text })));

/** Answers everything, the way a client would. */
function complete() {
  let p = sendAll(make());
  for (const [f, a] of [["style", "Minimal"], ["deadline", "20 March 2027"], ["budget", "INR"], ["content", "I will send text and photos"], ["features", "Order form and photo gallery"], ["done", "All 5 pages are live on my domain"]]) {
    p = E.answer(p, client, q(p, f).id, a, "en");
    expect(pt(p, f).status, f).toBe("confirmed");
    p = sendAll(p);
  }
  return p;
}

describe("project rules", () => {
  it("goes from request to approval by both sides", () => {
    let p = make();
    expect(p.status).toBe("requested");
    p = sendAll(p);
    expect(p.status).toBe("waiting_for_client");
    p = complete();
    expect(E.isReady(p.points)).toBe(true);
    p = E.approve(p, client, p.version);
    expect(p.status).not.toBe("approved");
    p = E.approve(p, dev, p.version);
    expect(p.status).toBe("approved");
  });
  it("a change after approval removes both approvals", () => {
    let p = complete();
    p = E.approve(E.approve(p, client, p.version), dev, p.version);
    const old = p.version;
    p = E.editPoint(p, dev, pt(p, "pages").id, "6 pages", "en");
    expect(p.status).not.toBe("approved");
    expect([E.approvedBy(p, "client"), E.approvedBy(p, "developer")]).toEqual([false, false]);
    expect(code(() => E.approve(p, client, old))).toBe("VERSION_CHANGED");
  });
  it("a developer edit is never confirmed until the client agrees", () => {
    let p = E.editPoint(make(), dev, pt(make(), "pages").id, "6 pages", "en");
    expect(pt(p, "pages")).toMatchObject({ status: "unclear", reason: "developer_edit" });
    p = sendAll(p);
    p = E.answer(p, client, q(p, "pages").id, "Yes", "en");
    expect(pt(p, "pages")).toMatchObject({ status: "confirmed", value: "6 pages", quote: "Yes" });
  });
  it("a client edit is checked like a reply", () => {
    const p = make();
    expect(pt(E.editPoint(p, client, pt(p, "deadline").id, "soon", "en"), "deadline").status).toBe("unclear");
    const ok = E.editPoint(p, client, pt(p, "deadline").id, "20 March 2027", "en");
    expect(pt(ok, "deadline")).toMatchObject({ status: "confirmed", source: "reply" });
    expect(ok.replies[0].text).toBe("20 March 2027");
  });
  it("only one developer can claim a post", () => {
    const p = E.claim(make(null), dev);
    expect(p.developer?.id).toBe("d");
    expect(code(() => E.claim(p, other))).toBe("ALREADY_CLAIMED");
    expect(code(() => E.claim(make(null), client))).toBe("NOT_ALLOWED");
  });
  it("strangers and wrong roles are stopped", () => {
    const p = sendAll(make());
    expect(code(() => E.editPoint(p, other, p.points[0].id, "9 pages", "en"))).toBe("NOT_ALLOWED");
    expect(code(() => E.answer(p, dev, q(p, "style").id, "Minimal", "en"))).toBe("NOT_ALLOWED");
    expect(code(() => E.sendQuestions(p, client, []))).toBe("NOT_ALLOWED");
    expect(code(() => E.approve(p, client, p.version))).toBe("NOT_READY");
  });
  it("the original never changes, and history records every step", () => {
    const p = complete();
    expect(p.originalText).toBe(SAMPLES.bakery.text);
    expect(p.history.filter((h) => h.action === "answered")).toHaveLength(6);
  });
  it("hides contact details", () => {
    const t = E.hideContacts("Call +91 98765 43210 or mail me@shop.in, site www.shop.in, insta @my.shop. Budget 40,000 by 15 March 2027, 5 pages");
    expect(t).not.toMatch(/98765|shop/);
    expect(t).toContain("Budget 40,000 by 15 March 2027, 5 pages");
    expect(E.hideContacts("987.654.3210, ९८७६५४३२१०, mybakery.shop")).toBe("•••, •••, •••");
    expect(E.hideContacts("Launch 15.03.2027. Budget 1,00,000")).toBe("Launch 15.03.2027. Budget 1,00,000");
  });
});
