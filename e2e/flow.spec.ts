import { expect, test, type Page } from "@playwright/test";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png` });
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => { throw e; });
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("503")) throw new Error(`${m.text()} ${m.location().url}`); });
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

test("claim, ask, answer, approve, then a change closes the window", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Log in to see this page.")).toBeVisible();
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await shot(page, "6-login");
  await page.getByRole("button", { name: /I am a developer/ }).click();
  await expect(page.getByRole("heading", { name: "Restaurant website" })).toBeVisible();
  await noSideScroll(page);
  await shot(page, "7-open");
  await page.getByRole("listitem").filter({ hasText: "Restaurant website" }).getByRole("button", { name: "Claim this project" }).click();
  await expect(page.getByRole("heading", { name: "Claim “Restaurant website”?" })).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, "7b-claim");
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByRole("listitem").filter({ hasText: "Restaurant website" }).getByRole("button", { name: "View brief" }).click();
  await page.waitForTimeout(400);
  await shot(page, "7c-view");
  await page.getByRole("dialog").getByRole("button", { name: "Claim this project" }).click();
  await page.getByRole("button", { name: "Yes, claim it" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Restaurant website" })).toBeVisible();
  await page.getByRole("tab", { name: "Questions" }).click();
  await page.getByRole("button", { name: /^Send \d/ }).click();
  await page.getByRole("button", { name: "Switch to client" }).click();
  const answer = async (question: string, words: string) => {
    const row = page.getByRole("listitem").filter({ hasText: question });
    await row.getByLabel("Your answer").fill(words);
    await row.getByRole("button", { name: "Save my answer" }).click();
  };
  await answer("What should visitors do", "See the menu and book a table");
  await answer("call this finished", "All 4 pages are live");
  await page.getByRole("tab", { name: "History" }).click();
  await noSideScroll(page);
  await page.getByRole("button", { name: "Approve this brief" }).click();
  await page.waitForTimeout(600);
  await shot(page, "8-history");
  await page.getByRole("button", { name: "Switch to developer" }).click();
  await page.getByRole("button", { name: "Approve this brief" }).click();
  await expect(page.getByText("Both sides approved this brief.")).toBeVisible();
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.getByRole("button", { name: "Edit: Pages" }).click();
  await page.getByLabel("Pages", { exact: true }).fill("9 pages");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Both sides approved this brief.")).toBeHidden();
  await expect(page.getByRole("button", { name: "Approve this brief" })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Restaurant website" })).toBeVisible();
});

test("a client can create a project from a sample", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /I am a client/ }).click();
  await page.getByRole("link", { name: "New request" }).click();
  await page.getByLabel("Project name").fill("My bakery");
  await noSideScroll(page);
  await shot(page, "9-new");
  await page.getByRole("button", { name: "Explore a sample brief" }).click();
  await page.getByRole("button", { name: "Bakery website" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My bakery" })).toBeVisible();
});

test("full screen opens, survives a page change and closes", async ({ page }) => {
  await page.goto("/");
  const on = () => page.evaluate(() => !!document.fullscreenElement);
  const button = page.getByRole("button", { name: "Full screen", exact: true });
  const [b, h] = [await button.boundingBox(), await page.getByRole("button", { name: "Hinglish", exact: true }).boundingBox()];
  expect(b!.x).toBeGreaterThanOrEqual(h!.x + h!.width);
  expect(Math.abs(b!.y + b!.height / 2 - h!.y - h!.height / 2)).toBeLessThan(6);
  await shot(page, "10-header");
  await button.click();
  await expect.poll(on).toBe(true);
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("No proof");
  expect(await on()).toBe(true);
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect.poll(on).toBe(false);
});
