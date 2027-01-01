import { expect, test } from "@playwright/test";
import { joined } from "./people";

// The stand-in for Google says yes at once. The real Google page needs a real account and is checked by hand.
test("Google login: choose a role once, log out, and come back", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "One last step" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Your name")).toHaveValue("Gauri Google");
  await expect(page.getByLabel("Email")).toHaveCount(0);

  // Without a role there is no way in
  expect((await page.request.get("/api/projects")).status()).toBe(401);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Choose client or developer first.")).toBeVisible();
  for (const data of [{ role: "admin", name: "G" }, { role: "client", name: "  " }, { role: "client", name: "x".repeat(81) }])
    expect((await page.request.post("/api/profile", { data })).status()).toBe(400);

  await page.getByText("I am a developer").click();
  await page.getByLabel("Your name").fill("Gauri");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/open$/);

  // The role is final
  const again = await page.request.post("/api/profile", { data: { role: "client", name: "Other" } });
  expect((await again.json()).user).toMatchObject({ role: "developer", name: "Gauri" });

  await page.getByRole("button", { name: "Log out" }).first().click();
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/open$/);
});

test("Google login that fails says so, and email still works", async ({ page }) => {
  await page.goto("/login?error=access_denied&error_description=The+user+said+no");
  await expect(page.getByText("Google login did not finish.")).toBeVisible();
  await page.goto("/login?code=wrong");
  await expect(page.getByText("Google login did not finish.")).toBeVisible();
  await joined(page, "client", "Meera");
});

test("strangers cannot make a profile, and the inputs show what to type", async ({ page }) => {
  expect((await page.request.post("/api/profile", { data: { role: "client", name: "No one" } })).status()).toBe(401);
  await page.goto("/login");
  await expect(page.getByPlaceholder("Enter email")).toBeVisible();
  await expect(page.getByPlaceholder("Enter password")).toBeVisible();
});
