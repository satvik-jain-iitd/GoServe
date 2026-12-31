// SCREEN-001 label 9, the first open. Runs on the 8 Dec PROPOSAL build (:4180), never on the untouched build.
// Option A = that build as it is. Option B = the same build with the name faded in first (0 to 0.4 s) and everything else 0.4 s later: simulated by seeking, for a storyboard only.
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/src_zip/GoServe-main/app/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s001/open"; fs.mkdirSync(OUT, { recursive: true }); const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (browser: import("@playwright/test").Browser) => browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
test("option B frames (simulated)", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await signinSetup(context, page, { size: { width: 412, height: 915 } });
  await page.goto("/customer/"); await page.waitForSelector(".ui-welcome[data-intro]", { timeout: 15000 });
  await page.evaluate(() => {
    const name = (a: Animation) => { const t = (a.effect as KeyframeEffect | null)?.target as Element | null; return !!t && t.matches("header h1, header .ui-zigzag"); };
    document.getAnimations().forEach((a) => { a.pause(); if (name(a)) a.cancel(); });
  });
  for (const tB of [200, 400, 1100, 2000, 2800, 3500, 4350, 4960]) {
    await page.evaluate((t) => { const tA = Math.max(0, t - 400);
      document.getAnimations().forEach((a) => { a.currentTime = tA; }); document.querySelector(".ui-welcome")!.toggleAttribute("data-card", tA >= 3850);
      document.querySelectorAll<HTMLElement>("header h1, header .ui-zigzag").forEach((e) => { e.style.opacity = String(Math.min(1, t / 400)); e.style.transform = "none"; }); }, tB);
    await page.waitForTimeout(320); await page.screenshot({ path: `${OUT}/B-${String(tB).padStart(4, "0")}.png` });
  }
  await context.close();
});
test("option A as built, with the thali pictures 2 s late", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await signinSetup(context, page, { size: { width: 412, height: 915 } });
  await page.route("**/brand/thali/*.png", async (r) => { await new Promise((res) => setTimeout(res, 2000)); await r.continue(); });
  await page.goto("/customer/"); await page.waitForSelector(".ui-welcome", { timeout: 15000 }); const t0 = Date.now(); const log: object[] = [];
  for (const at of [300, 1000, 1800, 2600, 3400]) {
    await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    const s = await page.evaluate(() => ({ intro: document.querySelector(".ui-welcome")?.hasAttribute("data-intro") ?? null, loaded: [...document.querySelectorAll<HTMLImageElement>(".ui-thali img")].filter((i) => i.complete && i.naturalWidth > 0).length, of: document.querySelectorAll(".ui-thali img").length, anims: document.getAnimations().length }));
    await page.screenshot({ path: `${OUT}/A-late-${at}.png` }); log.push({ at, real: Date.now() - t0, ...s });
  }
  facts.lateA = log; save(); await context.close();
});
