import { defineConfig, devices } from "@playwright/test";
const chrome = process.env.PW_CHROME ? { launchOptions: { executablePath: process.env.PW_CHROME } } : {};
export default defineConfig({
  testDir: ".", testMatch: process.env.ONLY ? new RegExp(process.env.ONLY) : /still\.spec\.ts/, outputDir: "./test-results", retries: 0, reporter: [["line"]], workers: 2, timeout: 45_000,
  projects: [{ name: "chromium", use: { ...devices["Pixel 7"], baseURL: "http://localhost:4190", timezoneId: "Asia/Kolkata", serviceWorkers: "block", isMobile: true, hasTouch: true, deviceScaleFactor: 2, ...chrome } }],
});
