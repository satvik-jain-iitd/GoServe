// SCREEN-001: first paint with Night chosen (is there a light flash?), and how long a signed-in open shows the ring when the menu is slow.
import { test } from "@playwright/test";
import { setup } from "/home/claude/work/app-asis/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s001"; const F = `${OUT}/facts3.json`; const facts: Record<string, unknown> = {};
test("night first paint", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181" });
  const page = await context.newPage(); const net = await setup(context, page, [], {}); net.state.anonymous = true as never;
  await page.addInitScript(() => localStorage.setItem("gs-theme", "night"));
  const cdp = await context.newCDPSession(page); const frames: { ts: number; data: string }[] = [];
  cdp.on("Page.screencastFrame", (f) => { frames.push({ ts: f.metadata.timestamp! * 1000, data: f.data }); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 }); await page.goto("/customer/"); await page.waitForTimeout(1200); await cdp.send("Page.stopScreencast");
  const origin = await page.evaluate(() => performance.timeOrigin); fs.mkdirSync(`${OUT}/cast-night`, { recursive: true });
  facts.night = frames.map((f) => { const t = Math.round(f.ts - origin); fs.writeFileSync(`${OUT}/cast-night/f${String(Math.max(t, 0)).padStart(5, "0")}.png`, Buffer.from(f.data, "base64")); return t; });
  fs.writeFileSync(F, JSON.stringify(facts, null, 1)); await context.close();
});
