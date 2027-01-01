import { expect, type Page } from "@playwright/test";

const PASSWORD = "only-for-tests";
/** Tests share one database, so each run of a test gets its own email addresses. */
export const emailFor = (name: string) => `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@example.com`;

export async function signUp(page: Page, role: "client" | "developer", name: string, email = emailFor(name)) {
  await page.goto("/login");
  await page.getByRole("tab", { name: "Sign up" }).click();
  await page.getByText(role === "client" ? "I am a client" : "I am a developer").click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign up" }).click();
  return email;
}

export async function joined(page: Page, role: "client" | "developer", name: string) {
  const email = await signUp(page, role, name);
  await expect(page).toHaveURL(role === "client" ? /dashboard/ : /open/);
  return email;
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}
