// QA 2, SCREEN-001, label 21: the first open on a 360 x 640 phone as built, and as card CR-0003 says (the thali at 70 % of the width).
// Expected is simulated for the picture only: the served bundle's size cap (Math.min(1.32, ...)) is lifted on its way to the page. Nothing in the app changes.
import { test, type Page } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/q001/exp"; const res: Record<string, unknown> = {};
const at = async (page: Page, ms: number) => { await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms); await page.waitForTimeout(90); };
for (const kind of ["cur", "exp"] as const) test(`first open 360 ${kind}`, async ({ browser }) => {
  const size = { width: 360, height: 640 };
  const c = await browser.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
  const page = await c.newPage(); await signinSetup(c, page, { size, intro: true });
  if (kind === "exp") await c.route("**/assets/main-*.js", async (r) => { const resp = await r.fetch(); const body = (await resp.text()).replace("Math.min(1.32,innerWidth*.7", "Math.min(9,innerWidth*.7"); res.patched = body.includes("Math.min(9,innerWidth*.7"); return r.fulfill({ response: resp, body }); });
  await page.goto("/customer/"); await page.waitForSelector('main.ui-welcome[data-intro="play"]', { timeout: 15000 }); await page.waitForTimeout(60);
  for (const t of [900, 1600, 2400, 3300, 3650, 3800, 4400]) { await at(page, t); await page.screenshot({ path: `${OUT}/${kind}-${t}.png` });
    if (t === 2400) res[`${kind}-thali`] = await page.evaluate(() => { const r = document.querySelector(".ui-thali")!.getBoundingClientRect(); const h = document.querySelector("main.ui-welcome header")!.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), headBottom: Math.round(h.bottom) }; }); }
  await page.evaluate(() => document.getAnimations().forEach((a) => a.play())); await page.waitForTimeout(6500); await page.screenshot({ path: `${OUT}/${kind}-end.png` });
  fs.writeFileSync(`${OUT}/facts-${kind}.json`, JSON.stringify(res, null, 1)); await c.close();
});
