import { expect, test } from "@playwright/test";
import { joined } from "./people";

// Chrome plays a test tone as the microphone, so the recording is a real one
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });
const shot = (page: import("@playwright/test").Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png` });

test("own questions and a voice message: add, remove, bring back, answer, record, hear", async ({ page, browser }) => {
  test.setTimeout(45_000);
  await joined(page, "client", "Asha");
  const ravi = await (await browser.newContext({ viewport: page.viewportSize(), baseURL: "http://localhost:3210" })).newPage();
  const name = `Ravi-${crypto.randomUUID().slice(0, 4)}`;
  await joined(ravi, "developer", name);
  await page.goto("/projects/new");
  await page.getByText("Choose a developer").click();
  await page.getByRole("combobox").selectOption({ label: name });
  await page.getByRole("button", { name: "Explore a sample brief" }).click();
  await page.getByRole("button", { name: "Clear request" }).click();
  await page.waitForURL(/projects\/[0-9a-f]{8}-/);
  const path = new URL(page.url()).pathname;

  await ravi.goto(path);
  await ravi.getByRole("tab", { name: "Questions" }).click();
  const add = async (text: string, way?: string, choices?: string) => {
    await ravi.getByRole("button", { name: "Add my own question" }).click();
    await ravi.getByLabel("Your question").fill(text);
    if (way) await ravi.getByRole("radio", { name: way }).check();
    if (choices) await ravi.getByLabel(/^Choices/).fill(choices);
    if (text.startsWith("Which colour")) await shot(ravi, "11-own-form");
    await ravi.getByRole("button", { name: "Add question" }).click();
    await expect(ravi.getByRole("button", { name: `Remove question: ${text}` })).toBeVisible();
  };
  await add("Do you have a logo?", "Yes or No");
  await add("Which colour do you like?", "From choices", "Blue, Green");
  await add("This one was a mistake");
  await ravi.getByRole("button", { name: "Remove question: This one was a mistake" }).click();
  await expect(ravi.getByRole("button", { name: /a mistake/ })).toHaveCount(0);
  await ravi.getByRole("button", { name: /^Remove question: Do you already have a domain/ }).click();
  await ravi.getByText("Removed questions (1)").click();
  await ravi.getByRole("button", { name: /^Bring back: Do you already have a domain/ }).click();
  await expect(ravi.getByText(/^Removed questions/)).toHaveCount(0);
  await shot(ravi, "12-own-list");
  await ravi.getByRole("button", { name: /^Send \d/ }).click();
  await expect(ravi.getByRole("heading", { name: "Waiting for the client" })).toBeVisible();
  // A question that is already with the client can still be taken back
  await ravi.getByRole("button", { name: /^Remove question: Do you already have a domain/ }).click();
  await expect(ravi.getByText("Removed questions (1)")).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: "Questions" }).click();
  await expect(page.getByText("Do you already have a domain")).toHaveCount(0);
  const logo = page.getByRole("listitem").filter({ hasText: "Do you have a logo?" });
  await logo.getByText("Yes", { exact: true }).click();
  await shot(page, "13-own-answer");
  await logo.getByRole("button", { name: "Save my answer" }).click();
  await expect(page.getByText("“Yes”")).toBeVisible();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Do you have a logo?" })).toContainText("Confirmed");
  await page.getByRole("tab", { name: "Questions" }).click();

  // A voice message
  await page.getByRole("button", { name: "Ask in chat" }).click();
  await page.getByRole("button", { name: "Record a voice message" }).click();
  await expect(page.getByRole("timer")).toHaveText("0:02", { timeout: 10_000 });
  await shot(page, "14-recording");
  await page.getByRole("button", { name: "Stop" }).click();
  const before = page.getByLabel("Listen before you send");
  await expect.poll(() => before.evaluate((a: HTMLAudioElement) => a.readyState)).toBeGreaterThan(0);
  await shot(page, "15-preview");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByLabel(/^Sound: voice-message/)).toBeVisible();
  // Cancel throws the next one away
  await page.getByRole("button", { name: "Record a voice message" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Write a message")).toBeVisible();
  await expect(before).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await ravi.getByRole("tab", { name: "Chat" }).click();
  const heard = ravi.getByLabel(/^Sound: voice-message/);
  await expect(heard).toBeVisible();
  const played = await heard.evaluate(async (a: HTMLAudioElement) => { a.muted = true; await a.play(); await new Promise((r) => setTimeout(r, 800)); return [a.currentTime, a.src.length > 0, (await fetch(a.src)).headers.get("content-type")]; });
  expect(played[0]).toBeGreaterThan(0.3);
  console.log("voice message type:", played[2]);

  // No permission: a clear message, and the chat still works
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
  await page.getByRole("button", { name: "Record a voice message" }).click();
  await expect(page.getByText("We could not use the microphone.")).toBeVisible();
  await ravi.context().close();
});
