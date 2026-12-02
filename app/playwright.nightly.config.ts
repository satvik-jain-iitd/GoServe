import { defineConfig, devices } from "@playwright/test";

// Story 1864: the nightly four-role journey on goserve-dev. One run, one worker. Needs SUPABASE_GOSERVE_DEV_URL and SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY (never a prod key: assertDev refuses it).
// Run: npx playwright test -c playwright.nightly.config.ts   (LIVE_URL changes the app address; the database is always dev)
export default defineConfig({
  testDir: "./tests/live",
  testMatch: /nightly.*\.live\.spec\.ts/,
  workers: 1,
  timeout: 180_000,
  reporter: [["list"], ["json", { outputFile: "test-results/nightly-run.json" }]],
  use: { baseURL: process.env.LIVE_URL ?? "https://goserve-app-dev.vercel.app" },
  projects: [{ name: "pixel7", use: { ...devices["Pixel 7"] } }],
});
