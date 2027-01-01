// The gate of the locked design (owner, 24 Dec 2026), run by hand: npx playwright test -c playwright.locked.config.ts
// It looks at the real build, on its own port and in its own folder. Until 24 Dec 2026 it looked at the development server, which loads the style files in another order: 128 of 128 were green
// while the real build showed the menu's title white on white. Never the development server again.
import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

const PORT = Number(process.env.LOCKED_PORT ?? 4190);
const use = { baseURL: `http://localhost:${PORT}`, timezoneId: "Asia/Kolkata", serviceWorkers: "block" as const, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
// Font hinting is off for Chromium only (Story #2052). On Linux, hinting gave whole-pixel glyph widths: "Rent for a month" was 119 px, the approved drawing has 110.4 px. With this flag it was
// 110.44 px, with the same browser and the same font file (run 52730684019). Proven for that one label only; the full locked suite must judge the rest. WebKit and the product are not touched.
const chrome = { launchOptions: { args: ["--font-render-hinting=none"], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) } };   // PW_CHROME: a machine whose browser is not where Playwright looks
const env = Object.fromEntries([...(base.webServer as { command: string }).command.matchAll(/(VITE_\w+)=(\S+)/g)].map((m) => [m[1], m[2]]));
export default defineConfig({
  testDir: "./tests/e2e/locked", outputDir: "./test-results/locked", retries: 0, reporter: [["line"]], workers: 2, timeout: 45_000,
  projects: [
    { name: "chromium", use: { ...devices["Pixel 7"], ...use, ...chrome }, testIgnore: /\.webkit\.spec\.ts$/ },
    { name: "webkit", use: { ...devices["iPhone 15"], ...use, viewport: { width: 393, height: 852 } }, testMatch: /\.webkit\.spec\.ts$/ },
  ],
  webServer: { command: `npm run build -- --outDir dist-locked --emptyOutDir && npx vite preview --outDir dist-locked --port ${PORT} --strictPort`, env, url: `http://localhost:${PORT}/customer/`, reuseExistingServer: !process.env.CI, timeout: 240_000 },
});
