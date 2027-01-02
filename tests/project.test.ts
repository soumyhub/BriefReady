import { describe, expect, it } from "vitest";
import * as E from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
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

describe("the developer's own questions", () => {
  const own = (p: E.Project) => p.questions.find((x) => E.isOwn(x) && x.status !== "answered")!;
  const ask = (p: E.Project, text = "Do you have a logo?", options = ["Yes", "No"]) => E.addQuestion(p, dev, text, options);
  const send = (p: E.Project) => E.sendQuestions(p, dev, [{ id: own(p).id, text: own(p).text }]);

  it("stays private until it is sent, then the client's answer is the proof", () => {
    const start = make();
    let p = ask(start);
    expect(p.version).toBe(start.version);
    for (const who of [client, dev]) expect(forReader(p, who).points).toHaveLength(start.points.length);
    expect(forReader(p, client).questions.some(E.isOwn)).toBe(false);
    p = send(p);
    expect(p.version).toBe(start.version + 1);
    expect(forReader(p, client).points).toHaveLength(start.points.length + 1);
    const id = own(p).pointId;
    p = E.answer(p, client, own(p).id, "Yes", "en");
    expect(p.points.find((x) => x.id === id)).toMatchObject({ status: "confirmed", value: "Yes", quote: "Yes", source: "reply" });
    expect(E.ownQuestion(p, id)?.text).toBe("Do you have a logo?");
  });
  it("asks the same words again after an unclear answer, and never blocks approval", () => {
    let p = send(ask(complete(), "Which colour do you like?", []));
    expect(E.isReady(p.points)).toBe(true);
    p = E.answer(p, client, own(p).id, "We will see", "en");
    expect(own(p)).toMatchObject({ status: "draft", text: "Which colour do you like?" });
    expect(E.answer(p, client, own(p).id, "x", "en")).toBe(p); // not sent yet
    p = send(p);
    p = E.answer(p, client, own(p).id, "Dark blue", "en");
    expect(p.points.at(-1)).toMatchObject({ status: "confirmed", value: "Dark blue" });
    p = E.editPoint(p, dev, p.points.at(-1)!.id, "Green", "en");
    expect(own(p)).toMatchObject({ kind: "confirm", status: "draft" });
    expect(E.ownQuestion(p, own(p).pointId)?.text).toBe("Which colour do you like?");
  });
  it("sending one after approval asks both sides to approve again", () => {
    let p = complete();
    p = E.approve(E.approve(p, client, p.version), dev, p.version);
    expect(ask(p).status).toBe("approved");
    p = send(ask(p));
    expect(E.approvedBy(p, "client")).toBe(false);
  });
  it("removes an own question completely, also after it was sent", () => {
    const start = make();
    expect(E.removeQuestion(ask(start), dev, own(ask(start)).id, true).points).toHaveLength(start.points.length + 1); // another id
    let p = ask(start);
    p = E.removeQuestion(p, dev, own(p).id, true);
    expect([p.points, p.questions]).toEqual([start.points, start.questions]);
    p = send(ask(start));
    p = E.removeQuestion(p, dev, own(p).id, true);
    expect(p.points).toEqual(start.points);
    expect(p.status).toBe("in_review");
  });
  it("keeps a removed question away until it is brought back", () => {
    let p = sendAll(make());
    const style = q(p, "style").id;
    p = E.removeQuestion(p, dev, style, true);
    expect(forReader(p, client).questions.some((x) => x.id === style)).toBe(false);
    p = E.answer(p, client, q(p, "content").id, "I will send text and photos", "en");
    expect(E.isRemoved(q(p, "style"))).toBe(true);
    expect(E.sendQuestions(p, dev, [{ id: q(p, "style").id, text: "x" }])).toBe(p);
    p = E.removeQuestion(p, dev, q(p, "style").id, false);
    expect(E.isRemoved(q(p, "style"))).toBe(false);
    const done = p.questions.find((x) => x.status === "answered")!;
    expect(E.removeQuestion(p, dev, done.id, true)).toBe(p);
  });
  it("is only for the developer of the project, ten at most", () => {
    expect(code(() => E.addQuestion(make(), client, "Hi?", []))).toBe("NOT_ALLOWED");
    expect(code(() => E.addQuestion(make(), other, "Hi?", []))).toBe("NOT_ALLOWED");
    expect(code(() => E.removeQuestion(make(), client, "q", true))).toBe("NOT_ALLOWED");
    let p = make();
    for (let i = 0; i < E.MAX_OWN; i++) p = ask(p, `Question ${i}?`);
    expect(code(() => ask(p))).toBe("NOT_ALLOWED");
  });
});
