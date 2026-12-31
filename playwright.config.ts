import { defineConfig } from "@playwright/test";

/** Uses the Chrome that is already installed. The build must exist: npm run build, then npm run e2e. */
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results/run",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  use: { baseURL: "http://localhost:3210", channel: "chrome", screenshot: "only-on-failure" },
  // No AI key here, so the "AI unavailable" path is tested for real and no test costs money
  webServer: { command: "npx next start -p 3210", url: "http://localhost:3210", env: { AI_API_KEY: "" } },
  projects: [
    { name: "computer", use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
});
