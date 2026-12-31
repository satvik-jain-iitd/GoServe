// Review harness (not part of the archive): pictures and measurements from the UNTOUCHED build served on :4181.
import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir: "/home/claude/work/review", testMatch: process.env.RV_MATCH ? new RegExp(process.env.RV_MATCH) : /s\d+\.spec\.ts$/, timeout: 60000, workers: 1, reporter: [["line"]],
  use: { baseURL: "http://localhost:4181", channel: "chrome", deviceScaleFactor: 2, serviceWorkers: "block" } });
