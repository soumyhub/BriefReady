import { expect, test, type Page } from "@playwright/test";
import { joined, logIn } from "./people";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png` });
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

/** One second of silence */
function wav() {
  const b = Buffer.alloc(44 + 8000, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + 8000, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(8000, 40);
  return b;
}

test("files and ratings: send a picture and a sound, approve, then rate each other", async ({ page, browser }) => {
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
  const path = new URL(page.url()).pathname, api = `/api${path}`;

  await page.getByRole("tab", { name: "Chat" }).click();
  await page.locator("input[type=file]").setInputFiles("public/scene/client-rest-960.webp");
  await expect(page.getByText("client-rest-960.jpg")).toBeVisible();
  await page.getByLabel("Write a message").fill("This is my shop");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const picture = page.getByRole("img", { name: "Picture: client-rest-960.jpg" });
  await expect(picture).toBeVisible();
  await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(960);
  await page.locator("input[type=file]").setInputFiles({ name: "note.wav", mimeType: "audio/wav", buffer: wav() });
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByLabel("Sound: note.wav")).toBeVisible();

  // The other person sees and hears both
  await ravi.goto(path);
  await ravi.getByRole("tab", { name: "Chat" }).click();
  await expect(ravi.getByRole("img", { name: "Picture: client-rest-960.jpg" })).toBeVisible();
  await expect.poll(() => ravi.getByLabel("Sound: note.wav").evaluate((a: HTMLAudioElement) => a.duration)).toBe(1);
  await noSideScroll(ravi);
  await shot(ravi, "10-files");

  // A web page with a picture's name is refused, and so is a stranger
  await page.locator("input[type=file]").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("This file type does not work here.")).toBeVisible();
  const messages = (await (await page.request.get(`${api}/messages`)).json()).messages;
  expect(messages).toHaveLength(2);
  const stranger = await (await browser.newContext({ baseURL: "http://localhost:3210" })).newPage();
  expect((await stranger.request.get(`${api}/files/${messages[0].id}`)).status()).toBe(401);
  await joined(stranger, "developer", "Sita");
  expect((await stranger.request.get(`${api}/files/${messages[0].id}`)).status()).toBe(403);
  expect((await stranger.request.get(`${api}/ratings`)).status()).toBe(403);

  // Ratings open only after both approve
  expect((await page.request.post(`${api}/ratings`, { data: { stars: 5, note: "" } })).status()).toBe(409);
  const { points, version } = (await (await page.request.get(api)).json()).project;
  let v = version;
  for (const [k, value] of [["purpose", "See the menu and book a table"], ["done", "All 4 pages are live"]] as const) {
    const point = points.find((x: { fieldKey: string; status: string }) => x.fieldKey === k && x.status !== "confirmed");
    if (point) v = (await (await page.request.patch(`${api}/points/${point.id}`, { data: { value, locale: "en" } })).json()).project.version;
  }
  for (const who of [page, ravi]) expect((await who.request.post(`${api}/approve`, { data: { version: v } })).status()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: `Work finished? Rate ${name}` }).click();
  await page.getByText("How was it to work together?").waitFor();
  await page.getByRole("radio", { name: "4 of 5 stars" }).check({ force: true });
  await page.getByLabel("A few words").fill("Clear and on time");
  await page.waitForTimeout(400);
  await shot(page, "11-rate");
  await page.getByRole("button", { name: "Save rating" }).click();
  await expect(page.getByText(`You gave ${name}`)).toBeVisible();
  await expect(page.getByText(`${name} has not rated yet.`)).toBeVisible();
  await ravi.reload();
  await expect(ravi.getByText("Asha has rated you.")).toBeVisible();
  await expect(ravi.getByText("Clear and on time")).toBeHidden();
  await ravi.getByRole("button", { name: "Work finished? Rate Asha" }).click();
  await ravi.getByRole("radio", { name: "5 of 5 stars" }).check({ force: true });
  await ravi.getByRole("button", { name: "Save rating" }).click();
  await expect(ravi.getByText("Clear and on time")).toBeVisible();
  await noSideScroll(ravi);
  await shot(ravi, "12-rated");
  // A small laptop: the rating can still be reached
  if (test.info().project.name === "computer") {
    await ravi.setViewportSize({ width: 1280, height: 600 });
    await ravi.getByText("Clear and on time").scrollIntoViewIfNeeded();
    await expect(ravi.getByText("Clear and on time")).toBeInViewport({ ratio: 1 });
    await shot(ravi, "14-rated-small");
  }
  await page.goto("/projects/new");
  await page.getByText("Choose a developer").click();
  await expect(page.getByRole("combobox").getByRole("option", { name: `${name}, 4 of 5 stars (1)` })).toBeAttached();
  await ravi.context().close();
  await stranger.context().close();
});

test("forgot password: ask for a link, choose a new password, log in with it", async ({ page }) => {
  const email = await joined(page, "client", "Meera");
  const id = (await (await page.request.get("http://localhost:3299/test/person?email=" + email)).json()).id;
  await page.getByRole("button", { name: "Log out" }).first().click();
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await page.getByLabel("Email").fill("nomail@example.com");
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByText("We cannot send email to this address yet.")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await noSideScroll(page);
  await shot(page, "13-reset");
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(`/reset?code=${id}`);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await page.getByLabel("New password").fill("only-for-tests");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("This is your old password.")).toBeVisible();
  await page.getByLabel("New password").fill("a-new-one-for-tests");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your new password is saved.")).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.getByRole("button", { name: "Log out" }).first().click();
  await logIn(page, email);
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await logIn(page, email, "a-new-one-for-tests");
  await expect(page).toHaveURL(/dashboard/);
});

test("an old password link says so", async ({ page }) => {
  await page.goto("/reset?code=wrong");
  await expect(page.getByText("This link is old")).toBeVisible();
  await page.goto("/reset?error=access_denied&error_code=otp_expired");
  await expect(page.getByText("This link is old")).toBeVisible();
});
