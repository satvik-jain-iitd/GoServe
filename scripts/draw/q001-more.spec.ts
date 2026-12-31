// QA 2, SCREEN-001: the thali's size through the first open at four phone sizes, and no network with no sign-in after 6 s.
import { test } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/q001"; const res: Record<string, unknown> = {};
test("thali size by phone", async ({ browser }) => { test.setTimeout(120000);
  for (const [w, h] of [[360, 640], [360, 800], [390, 844], [412, 915]] as const) {
    const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
    const page = await c.newPage(); await signinSetup(c, page, { size: { width: w, height: h }, intro: true });
    await page.goto("/customer/"); await page.waitForSelector('main.ui-welcome[data-intro="play"]');
    await page.waitForTimeout(1500); const mid = await page.evaluate(() => Math.round(document.querySelector(".ui-thali")!.getBoundingClientRect().width));
    await page.waitForTimeout(5000); const end = await page.evaluate(() => { const r = document.querySelector(".ui-thali")!.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.y)]; });
    if (w === 360 && h === 800) await page.screenshot({ path: `${OUT}/end-360x800.png` });
    res[`${w}x${h}`] = { centre: mid, centreShare: Math.round((mid / w) * 100), end: end[0], endShare: Math.round((end[0] / w) * 100), endTop: end[1] }; await c.close();
  }
  fs.writeFileSync(`${OUT}/thali-sizes.json`, JSON.stringify(res, null, 1));
});
test("no network, no sign-in, after 6 s", async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
  await c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
  const page = await c.newPage(); await signinSetup(c, page, { size: { width: 360, height: 640 } });
  await c.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected"));
  await page.goto("/customer/"); await page.waitForTimeout(6000); await page.screenshot({ path: `${OUT}/nonet-360-day-6s.png` });
  fs.writeFileSync(`${OUT}/nonet-6s.json`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => b.textContent?.trim()))));
  await page.getByRole("button", { name: /Google/ }).click().catch(() => {}); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/nonet-360-day-tap-google.png` });
  await c.close();
});
