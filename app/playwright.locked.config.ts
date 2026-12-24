// The gate of the locked design (owner, 24 Dec 2026), run by hand: npx playwright test -c playwright.locked.config.ts
// The app comes from the dev server on its own port, so the gate can run beside anything else; the whole e2e run uses the real build as before.
import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

const PORT = Number(process.env.LOCKED_PORT ?? 4190);
const use = { baseURL: `http://localhost:${PORT}`, timezoneId: "Asia/Kolkata", serviceWorkers: "block" as const, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const chrome = process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {};   // a machine whose browser is not where Playwright looks
const env = Object.fromEntries([...(base.webServer as { command: string }).command.matchAll(/(VITE_\w+)=(\S+)/g)].map((m) => [m[1], m[2]]));
export default defineConfig({
  testDir: "./tests/e2e/locked", retries: 0, reporter: [["line"]], workers: 2, timeout: 45_000,
  projects: [
    { name: "chromium", use: { ...devices["Pixel 7"], ...use, ...chrome }, testIgnore: /\.webkit\.spec\.ts$/ },
    { name: "webkit", use: { ...devices["iPhone 15"], ...use, viewport: { width: 393, height: 852 } }, testMatch: /\.webkit\.spec\.ts$/ },
  ],
  webServer: { command: `npx vite --port ${PORT} --strictPort`, env, url: `http://localhost:${PORT}/customer/`, reuseExistingServer: true, timeout: 120_000 },
});
