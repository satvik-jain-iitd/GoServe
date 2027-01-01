// All four apps at the same time against the real server of the city (city/up.sh). Run: npx playwright test -c playwright.city.config.ts
import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

process.env.TZ = "Asia/Kolkata";
const file = `${process.env.CITY_RUN ?? "/tmp/goserve-city"}/keys.json`;
if (!existsSync(file)) throw new Error("The city is not up. Start it first: city/up.sh");
const keys = JSON.parse(readFileSync(file, "utf8"));
const env = { VITE_SUPABASE_URL: "http://localhost:54321", VITE_SUPABASE_ANON_KEY: keys.anon, VITE_VAPID_PUBLIC_KEY: keys.vapid_public, VITE_MAP_TILES: "http://localhost:54321/edge/tiles/{z}/{x}/{y}.png", VITE_BUILD: "city000" };
export default defineConfig({
  testDir: "./tests/city", outputDir: "./test-results/city", retries: 0, workers: 1, fullyParallel: false, timeout: 180_000, expect: { timeout: 20_000 }, reporter: [["line"]],
  use: { ...devices["Pixel 7"], baseURL: "http://localhost:4200", timezoneId: "Asia/Kolkata", locale: "en-IN", actionTimeout: 30_000, trace: "retain-on-failure", ...(process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {}) },
  webServer: { command: "npm run build -- --outDir dist-city --emptyOutDir && npx vite preview --outDir dist-city --port 4200 --strictPort", env, url: "http://localhost:4200/customer/", reuseExistingServer: true, timeout: 180_000 },
});
