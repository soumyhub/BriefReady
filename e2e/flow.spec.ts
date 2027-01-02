import { expect, test, type Browser, type Page } from "@playwright/test";
import { emailFor, joined, logIn, signUp } from "./people";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png` });
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error" && !/503|40[0-9]|422/.test(m.text())) throw new Error(`${m.text()} ${m.location().url}`); });
});

test("sample review: a window opens when the client answers", async ({ page }) => {
  await page.goto("/");
  await noSideScroll(page);
  await page.waitForLoadState("networkidle");
  await shot(page, "1-home");
  await page.getByRole("button", { name: "Explore a sample brief" }).click();
  await page.getByRole("button", { name: "Bakery website" }).click();
  await expect(page.getByText("Sample result")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Pages,? ?Confirmed/ })).toBeVisible();
  await noSideScroll(page);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  await shot(page, "2-review");

  await page.getByRole("button", { name: "1 AI claim rejected" }).click();
  await expect(page.getByText("“accept payments”")).toBeVisible();

  await page.getByRole("tab", { name: "Questions" }).click();
  await page.getByRole("button", { name: /which currency/i }).click();
  await page.getByLabel("Your answer").fill("We will see");
  await page.getByRole("button", { name: "Save my answer" }).click();
  await page.getByRole("button", { name: /which currency/i }).click();
  await expect(page.getByText("The answer does not settle this yet.")).toBeVisible();
  await page.getByLabel("Your answer").fill("INR 40,000");
  await page.getByRole("button", { name: "Save my answer" }).click();
  await expect(page.getByRole("button", { name: /^Budget,? ?Confirmed/ })).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, "3-questions");
  await page.getByRole("tab", { name: "Brief" }).click();
  await shot(page, "4-brief");
});

test("the client's words and the windows belong together", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore a sample brief" }).click();
  await page.getByRole("button", { name: "Bakery website" }).click();
  await page.getByRole("tab", { name: "Original" }).click();
  const words = page.getByRole("button", { name: /^“ASAP”/ });
  await words.focus();
  await page.keyboard.press("Enter");
  await expect(words).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("This word can mean different things.")).toBeVisible();
  if (info.project.name !== "computer") return;
  await expect(page.locator(".thread")).toHaveCount(1);
  await page.getByRole("button", { name: /^Budget,? ?Unclear/ }).click();
  await expect(words).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "1 AI claim rejected" }).click();
  await expect(page.locator('.window[data-warn="hold"]')).toHaveCount(1);
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.locator(".thread")).toHaveCount(0);
});

test("sound is off until someone turns it on, and the choice is kept", async ({ page }) => {
  const files: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/sound/")) files.push(r.url()); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(files).toHaveLength(0);
  await page.getByRole("button", { name: "Experience the Haveli with sound" }).click();
  await expect.poll(() => files.length).toBe(2);
  await page.getByRole("button", { name: "Sound settings. Sound is on." }).click();
  await page.getByRole("switch", { name: "Music" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Sound settings. Sound is on." }).click();
  await expect(page.getByRole("switch", { name: "Music" })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("switch", { name: "Sound effects" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("switch", { name: "Music" })).toBeHidden();
});

test("language change keeps the typed text", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("textbox");
  await box.fill("My own words");
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("खिड़कियाँ");
  await expect(box).toHaveValue("My own words");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await noSideScroll(page);
  await shot(page, "5-hindi");
});

test("AI failure and long text keep the message", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("textbox");
  await box.fill("Need a shop website");
  await page.getByRole("button", { name: "Find the missing details" }).click();
  await expect(page.getByText("The AI did not respond. Your text is safe.")).toBeVisible();
  await expect(box).toHaveValue("Need a shop website");
  await box.fill("a".repeat(4001));
  await page.getByRole("button", { name: "Find the missing details" }).click();
  await expect(page.getByText("This is over 4,000 characters.")).toBeVisible();
});

/** A second person, in their own browser. */
async function another(browser: Browser, page: Page, role: "client" | "developer", name: string) {
  const other = await (await browser.newContext({ viewport: page.viewportSize(), baseURL: "http://localhost:3210" })).newPage();
  await joined(other, role, name);
  return other;
}
async function create(page: Page, title: string, sample: string) {
  await page.goto("/projects/new");
  await page.getByLabel("Project name").fill(title);
  await page.getByRole("button", { name: "Explore a sample brief" }).click();
  await page.getByRole("button", { name: sample }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return page.url().split("/").pop()!;
}

test("two people: claim, ask, answer, approve, then a change closes the window", async ({ page, browser }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Log in to see this page.")).toBeVisible();
  await joined(page, "client", "Asha");
  const title = `Asha cafe ${crypto.randomUUID().slice(0, 4)}`;
  const id = await create(page, title, "Clear request");
  const ravi = await another(browser, page, "developer", "Ravi");
  const post = ravi.getByRole("listitem").filter({ hasText: title });
  await expect(post).toBeVisible();
  await noSideScroll(ravi);
  await shot(ravi, "7-open");
  await post.getByRole("button", { name: "Claim this project" }).click();
  await expect(ravi.getByRole("heading", { name: `Claim “${title}”?` })).toBeVisible();
  await ravi.waitForTimeout(400);
  await shot(ravi, "7b-claim");
  await ravi.getByRole("button", { name: "Not now" }).click();
  await post.getByRole("button", { name: "View brief" }).click();
  await ravi.waitForTimeout(400);
  await shot(ravi, "7c-view");
  await ravi.getByRole("dialog").getByRole("button", { name: "Claim this project" }).click();
  await ravi.getByRole("button", { name: "Yes, claim it" }).click();
  await expect(ravi.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await ravi.getByRole("tab", { name: "Questions" }).click();
  await ravi.getByRole("button", { name: /^Send \d/ }).click();
  await expect(ravi.getByRole("heading", { name: "Waiting for the client" })).toBeVisible();

  // Asha did not reload: her page finds the questions by itself
  await page.getByRole("tab", { name: "Questions" }).click();
  const answer = async (question: string, words: string) => {
    const row = page.getByRole("listitem").filter({ hasText: question });
    await row.getByLabel("Your answer").fill(words, { timeout: 15_000 });
    await row.getByRole("button", { name: "Save my answer" }).click();
    await expect(page.getByText(`“${words}”`)).toBeVisible();
  };
  await answer("What should visitors do", "See the menu and book a table");
  await answer("call this finished", "All 4 pages are live");
  await page.getByRole("tab", { name: "History" }).click();
  await noSideScroll(page);
  await page.getByRole("button", { name: "Approve this brief" }).click();
  await expect(page.getByText("You approved this version.")).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, "8-history");
  await ravi.reload();
  await ravi.getByRole("button", { name: "Approve this brief" }).click();
  await expect(ravi.getByText("Both sides approved this brief.")).toBeVisible();
  await ravi.getByRole("tab", { name: "Brief" }).click();
  await ravi.getByRole("button", { name: "Edit: Pages" }).click();
  await ravi.getByLabel("Pages", { exact: true }).fill("9 pages");
  await ravi.getByRole("button", { name: "Save" }).click();
  await expect(ravi.getByText("Both sides approved this brief.")).toBeHidden();
  await expect(ravi.getByRole("button", { name: "Approve this brief" })).toBeDisabled();
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  const original = (await (await page.request.get(`/api/projects/${id}`)).json()).project.originalText;
  expect(original).toContain("I need 4 pages");
  await ravi.context().close();
});

test("the palace in a project: pick a window, follow the question, open it with an answer", async ({ page, browser }, info) => {
  test.skip(info.project.name === "phone", "phones show one window up close");
  await joined(page, "client", "Asha");
  const title = `Palace ${crypto.randomUUID().slice(0, 4)}`, id = await create(page, title, "Clear request");
  const windows = page.getByRole("group", { name: "Details" }), thread = page.locator("path.thread");
  await expect(windows.getByRole("button", { name: "Pages Confirmed" })).toHaveAttribute("aria-pressed", "true");
  await expect(thread).toBeVisible();
  await windows.getByRole("button", { name: "Budget Confirmed" }).click();
  await expect(page.getByRole("button", { name: /INR 40,000.*Budget/ })).toHaveAttribute("aria-pressed", "true");
  await expect(thread).toBeVisible();

  const ravi = await another(browser, page, "developer", "Ravi");
  expect((await ravi.request.post(`/api/projects/${id}/claim`)).ok()).toBe(true);
  await ravi.goto(`/projects/${id}`);
  await ravi.getByRole("tab", { name: "Questions" }).click();
  await ravi.getByRole("button", { name: /^Send \d/ }).click();
  await expect(ravi.getByRole("heading", { name: "Waiting for the client" })).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: "Questions" }).click();
  await windows.getByRole("button", { name: "Finished when Missing" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "call this finished" });
  await expect(row.locator("[data-thread-from]")).toBeVisible();
  await row.getByLabel("Your answer").fill("All 4 pages are live");
  await row.getByRole("button", { name: "Save my answer" }).click();
  await expect(windows.getByRole("button", { name: "Finished when Confirmed" })).toBeVisible();
  // The whole page still fits on one screen
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  await ravi.context().close();
});

test("a client sends a project straight to one developer", async ({ page, browser }) => {
  const name = `Dev${crypto.randomUUID().slice(0, 6)}`;
  const developer = await another(browser, page, "developer", name);
  await joined(page, "client", "Asha");
  await page.getByRole("link", { name: "New request" }).click();
  await page.getByLabel("Project name").fill("My bakery");
  await page.getByText("Choose a developer").click();
  await page.getByRole("button", { name: "Explore a sample brief" }).click();
  await page.getByRole("button", { name: "Bakery website" }).click();
  await expect(page.getByText("Choose a developer from the list.")).toBeVisible();
  await page.getByRole("combobox").selectOption({ label: name });
  await expect(page.getByText("Choose a developer from the list.")).toBeHidden();
  await noSideScroll(page);
  await shot(page, "9-new");
  await page.getByRole("button", { name: "Check and create" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My bakery" })).toBeVisible();
  await developer.goto("/dashboard");
  await expect(developer.getByRole("link", { name: "My bakery" })).toBeVisible();
  await developer.context().close();
});

test("the server guards every project", async ({ page, browser }, info) => {
  test.skip(info.project.name === "phone", "No screen is involved");
  await joined(page, "client", "Asha");
  const api = async (who: Page, method: string, path: string, data?: object) => {
    const r = await who.request.fetch(`/api${path}`, { method, data });
    const json = await r.json();
    return { status: r.status(), code: json.error?.code, json };
  };
  const made = await api(page, "POST", "/projects", { title: "Call me@shop.in", text: "I need 4 pages: Home, About, Menu, Contact. Launch on 15 March 2027. Budget is INR 40,000. I will send all text and photos. Customers should book a table online.", developerId: null, points: [{ status: "confirmed" }], status: "approved" });
  expect(made.status).toBe(201);
  const p = made.json.project, at = `/projects/${p.id}`;
  expect(p.status).toBe("open");
  expect(p.questions).toEqual([]);

  const [ravi, dev2, meera] = [await another(browser, page, "developer", "Ravi"), await another(browser, page, "developer", "Kiran"), await another(browser, page, "client", "Meera")];
  const nobody = await (await browser.newContext({ baseURL: "http://localhost:3210" })).newPage();
  for (const [method, path] of [["GET", "/projects"], ["GET", at], ["POST", `${at}/claim`], ["GET", "/open-posts"], ["GET", "/developers"], ["POST", "/projects"]]) expect((await api(nobody, method, path, method === "POST" ? {} : undefined)).code, path).toBe("NOT_SIGNED_IN");
  for (const who of [meera, ravi]) expect((await api(who, "GET", at)).code).toBe("NOT_ALLOWED");
  expect((await api(meera, "PATCH", `${at}/points/p1`, { value: "9 pages" })).code).toBe("NOT_ALLOWED");
  expect((await api(meera, "POST", `${at}/claim`)).code).toBe("NOT_ALLOWED");
  expect((await api(ravi, "GET", "/developers")).code).toBe("NOT_ALLOWED");
  expect((await api(ravi, "POST", "/projects", { text: "x", developerId: null })).code).toBe("NOT_ALLOWED");
  expect((await api(page, "GET", "/projects/not-an-id")).code).toBe("NOT_ALLOWED");

  const post = (await api(ravi, "GET", "/open-posts")).json.posts.find((x: { id: string }) => x.id === p.id);
  expect(Object.keys(post).sort()).toEqual(["createdAt", "id", "open", "points", "publicText", "sample", "title"]);
  expect(post.title).toBe("Call •••");
  expect(post.points.every((x: { quote: unknown }) => x.quote === null)).toBe(true);

  expect((await api(page, "POST", `${at}/approve`, { version: 1 })).code).toBe("NOT_READY");
  const claims = await Promise.all([ravi, dev2].map((d) => api(d, "POST", `${at}/claim`)));
  expect(claims.map((c) => c.code ?? "ok").sort()).toEqual(["ALREADY_CLAIMED", "ok"]);
  const winner = claims[0].code ? dev2 : ravi, loser = claims[0].code ? ravi : dev2;
  expect((await api(loser, "GET", at)).code).toBe("NOT_ALLOWED");

  const drafts = (await api(winner, "GET", at)).json.project.questions;
  expect(drafts.length).toBeGreaterThan(0);
  expect((await api(page, "GET", at)).json.project.questions).toEqual([]);
  expect((await api(page, "POST", `${at}/questions/send`, { questions: [{ id: drafts[0].id, text: "x" }] })).code).toBe("NOT_ALLOWED");
  expect((await api(winner, "POST", `${at}/questions/send`, { questions: drafts.map((q: { id: string; text: string }) => ({ id: q.id, text: q.text })) })).json.project.status).toBe("waiting_for_client");
  expect((await api(winner, "POST", `${at}/questions/${drafts[0].id}/reply`, { text: "yes" })).code).toBe("NOT_ALLOWED");
  expect((await api(page, "POST", `${at}/questions/${drafts[0].id}/reply`, { text: "a".repeat(1001) })).code).toBe("INVALID_INPUT");
  expect((await api(page, "POST", `${at}/questions/${drafts[0].id}/reply`, { text: "bad \0 text" })).code).toBe("INVALID_INPUT");

  // Two answers at the same moment are both kept, and a double click saves one
  const replies = await Promise.all([drafts[0], drafts[1], drafts[0]].map((q: { id: string }) => api(page, "POST", `${at}/questions/${q.id}/reply`, { text: " See the menu 🎂 " })));
  expect(replies.map((r) => r.status)).toEqual([200, 200, 200]);
  const now = (await api(page, "GET", at)).json.project;
  expect(now.replies.map((r: { text: string }) => r.text)).toEqual([" See the menu 🎂 ", " See the menu 🎂 "]);
  expect(now.version).toBe(3);
  expect((await api(page, "POST", `${at}/approve`, { version: 1 })).code).toBe("VERSION_CHANGED");

  // Going around our routes, straight to the database address, with the client's own token
  const direct = await page.evaluate(async (pid) => {
    const raw = document.cookie.split("; ").filter((c) => /^sb-[^=]*-auth-token(\.\d+)?=/.test(c)).sort().map((c) => c.slice(c.indexOf("=") + 1)).join("");
    const token = JSON.parse(atob(raw.replace("base64-", "").replace(/-/g, "+").replace(/_/g, "/"))).access_token;
    const headers = { apikey: "test-public", authorization: `Bearer ${token}`, "content-type": "application/json" };
    const go = async (path: string, init: RequestInit = {}) => { const r = await fetch(`http://localhost:3299/rest/v1${path}`, { headers, ...init }); return { status: r.status, json: await r.json() }; };
    return [await go("/projects"), await go("/points", { method: "PATCH", body: JSON.stringify({ status: "confirmed" }) }), await go("/rpc/project_json", { method: "POST", body: JSON.stringify({ pid }) }), await go("/rpc/open_posts", { method: "POST", body: JSON.stringify({ uid: pid }) })];
  }, p.id);
  expect(direct[0].json.map((x: { id: string }) => x.id)).toEqual([p.id]);
  expect(direct.slice(1).map((d) => d.status)).toEqual([403, 403, 403]);
  await Promise.all([ravi, dev2, meera, nobody].map((x) => x.context().close()));
});

test("full screen opens, survives a page change and closes", async ({ page }) => {
  await page.goto("/");
  const on = () => page.evaluate(() => !!document.fullscreenElement);
  const button = page.getByRole("button", { name: "Full screen", exact: true });
  const [b, h] = [await button.boundingBox(), await page.getByRole("button", { name: "Hinglish", exact: true }).boundingBox()];
  // One row on computers. On phones the two buttons sit above the languages.
  if (test.info().project.name === "computer") {
    expect(b!.x).toBeGreaterThanOrEqual(h!.x + h!.width);
    expect(Math.abs(b!.y + b!.height / 2 - h!.y - h!.height / 2)).toBeLessThan(6);
  } else expect(b!.y + b!.height).toBeLessThanOrEqual(h!.y + 1);
  await shot(page, "10-header");
  await button.click();
  await expect.poll(on).toBe(true);
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("No proof");
  expect(await on()).toBe(true);
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect.poll(on).toBe(false);
});

test("login says what is wrong, and a stranger cannot open a project", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await noSideScroll(page);
  await shot(page, "6-login");
  const email = emailFor("asha");
  await logIn(page, email);
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await page.getByRole("tab", { name: "Sign up" }).click();
  await expect(page.getByText("Wrong email or password.")).toBeHidden();
  await page.getByLabel("Your name").fill("Asha");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("Choose client or developer first.")).toBeVisible();
  await page.getByText("I am a client").click();
  await page.waitForTimeout(600);
  await noSideScroll(page);
  await page.screenshot({ path: `test-results/shots/${test.info().project.name}-6b-signup.png`, fullPage: true });
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/dashboard/);
  const id = await create(page, "Private shop", "Bakery website");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Private shop" })).toBeVisible();
  await page.goto("/login");
  await expect(page).toHaveURL(/dashboard/);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await signUp(page, "client", "Asha", email);
  await expect(page.getByText("This email already has an account. Log in instead.")).toBeVisible();
  await joined(page, "client", "Meera");
  await page.goto(`/projects/${id}`);
  await expect(page.getByText("You do not have access to this project.")).toBeVisible();
});

test("sign up asks for the email link when confirmation is on", async ({ page }) => {
  await signUp(page, "developer", "Confirm");
  await expect(page.getByText("Open the link we sent to your email")).toBeVisible();
});

test("an old session is renewed on the server, and a false one is refused", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "No screen is involved");
  await joined(page, "client", "Asha");
  const jar = page.context();
  const all = (await jar.cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name));
  const session = JSON.parse(Buffer.from(all.map((c) => c.value).join("").replace("base64-", ""), "base64url").toString());
  const use = async (change: object) => {
    await jar.clearCookies();
    await jar.addCookies([{ name: all[0].name.replace(/\.\d+$/, ""), value: `base64-${Buffer.from(JSON.stringify({ ...session, ...change })).toString("base64url")}`, url: "http://localhost:3210" }]);
    return page.request.get("/api/projects");
  };
  const old = Math.floor(Date.now() / 1000) - 60;
  const renewed = await use({ expires_at: old });
  expect(renewed.status()).toBe(200);
  expect(renewed.headers()["set-cookie"]).toContain("auth-token");
  expect(renewed.headers()["cache-control"]).toContain("no-store");
  expect((await use({ expires_at: old, refresh_token: "used-before" })).status()).toBe(401);
  const stranger = Buffer.from(JSON.stringify({ sub: crypto.randomUUID(), exp: old + 9999 })).toString("base64url");
  expect((await use({ access_token: `${session.access_token.split(".")[0]}.${stranger}.e30` })).status()).toBe(401);
});

test("chat and currency: both people write, a stranger cannot read", async ({ page, browser }) => {
  const rates = { date: "2027-01-02", perUsd: { USD: 1, INR: 100, EUR: 0.9, GBP: 0.8, AED: 3.6725 } };
  await page.context().route("**/api/rates", (r) => r.fulfill({ json: rates }));
  await joined(page, "client", "Asha");
  const title = `Chat cafe ${crypto.randomUUID().slice(0, 4)}`;
  const id = await create(page, title, "Clear request");
  await page.getByRole("tab", { name: "Chat" }).click();
  await expect(page.getByText("Chat opens when a developer claims this post.")).toBeVisible();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByText("≈ $400")).toBeVisible();
  await page.getByLabel("See it in").selectOption("EUR");
  await expect(page.getByText("≈ €360")).toBeVisible();
  await noSideScroll(page);

  const ravi = await another(browser, page, "developer", "Ravi");
  await ravi.getByRole("listitem").filter({ hasText: title }).getByRole("button", { name: "Claim this project" }).click();
  await ravi.getByRole("button", { name: "Yes, claim it" }).click();
  await ravi.getByRole("tab", { name: "Chat" }).click();
  await ravi.getByLabel("Write a message").fill("Hello Asha, can we talk about the 4 pages?");
  await ravi.getByLabel("Write a message").press("Enter");
  await expect(ravi.getByRole("log").getByText("can we talk")).toBeVisible();
  await expect(ravi.getByLabel("Write a message")).toHaveValue("");

  await page.reload();
  await page.getByRole("tab", { name: "Chat" }).click();
  await expect(page.getByRole("log").getByText("can we talk")).toBeVisible();
  await page.getByLabel("Write a message").fill("हाँ, ज़रूर");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(ravi.getByRole("log").getByText("हाँ, ज़रूर")).toBeVisible({ timeout: 15_000 });
  // No AI key in tests: the message stays and the error is clear
  await ravi.getByRole("button", { name: "Translate to English" }).click();
  await expect(ravi.getByRole("alert").filter({ hasText: "The AI did not respond" })).toBeVisible();
  await noSideScroll(ravi);
  await shot(ravi, "9-chat");

  const sita = await another(browser, page, "developer", "Sita");
  expect((await sita.request.get(`/api/projects/${id}/messages`)).status()).toBe(403);
  expect((await sita.request.post(`/api/projects/${id}/messages`, { data: { text: "hi" } })).status()).toBe(403);
  expect((await page.request.post(`/api/projects/${id}/messages`, { data: { text: "   " } })).status()).toBe(400);
  await ravi.context().close();
  await sita.context().close();
});
