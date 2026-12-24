import { defineConfig, devices } from "@playwright/test";
import { SCREEN_MAX_DIFF_PIXELS, SCREEN_THRESHOLD } from "./tests/e2e/gate";

// Story 2039: India time for the browser and for the test code, as for real users, so midnight is India's midnight on CI (UTC) too.
process.env.TZ = "Asia/Kolkata";

const LOCKED = /\/locked\//;   // the locked design has its own run on the same kind of build (playwright.locked.config.ts)
// E2E runs against the production build served by `vite preview`: the real artifact, service worker included.
// It has its own port (4180) so a preview you started by hand with real keys is never reused by mistake.
export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results/e2e",   // each kind of run its own folder: a start empties it, and it emptied the others' (24 Dec 2026)
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  // Story 821: the accepted screen pictures sit in one folder with no operating system in the name (they are made on the CI machine). 10 pixels
  // may differ: enough for a stray anti-aliased edge, far below a changed letter, a padding or a colour (a ratio such as 0.1 percent let a typo through).
  snapshotPathTemplate: "{testDir}/screens-baseline/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixels: SCREEN_MAX_DIFF_PIXELS, threshold: SCREEN_THRESHOLD, animations: "disabled" } },   // story 1598: both in tests/e2e/gate.ts
  use: { baseURL: "http://localhost:4180", trace: "retain-on-failure", timezoneId: "Asia/Kolkata" },   // story #1920: a flaky failure on CI leaves its trace in the e2e artifact, so the cause is read, not guessed
  projects: [
    { name: "chromium", use: { ...devices["Pixel 7"] }, testIgnore: [/bill-offers-off\.spec\.ts$/, LOCKED, process.env.BOARD_MATCH ? /\.webkit\.spec\.ts$/ : process.env.REGRESSION ? /\.webkit\.spec\.ts$|board-match\.spec\.ts$/ : /\.webkit\.spec\.ts$|board-match\.spec\.ts$|regression\//] },   // story #1168: the board-match spec runs only in its own job (BOARD_MATCH=1), not in the merge gate
    { name: "webkit", use: { ...devices["iPhone 13"], serviceWorkers: "block" }, testMatch: /\.webkit\.spec\.ts$/, testIgnore: LOCKED },   // story #616: the iPhone engine, for the few things that differ there (the switch). Story #646: in WebKit a request the service worker handles can skip context.route and reach the real network, so no service worker here.
  ],
  webServer: {
    // Test keys are baked into the build; the specs answer those hosts themselves.
    command:
      "VITE_SUPABASE_URL=https://test.supabase.co VITE_SUPABASE_ANON_KEY=anon-test VITE_VAPID_PUBLIC_KEY=AQID VITE_STYLEGUIDE=1 VITE_MAP_TILES=https://tiles.test/{z}/{x}/{y}.png VITE_SIM_URL=https://sim.test/gs-sim VITE_SIM_CLEAR=1 VITE_ENGINE_URL=https://engine.test/gs-engine VITE_PAYMENTS_PLACEHOLDER=1 VITE_OFFERS=1 VITE_PAYMENTS_DEV_SECRET=dev-secret VITE_AUTOPILOT_MS=300 npm run build && npm run preview -- --port 4180 --strictPort",
    url: "http://localhost:4180",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
