// SCREEN-001 round 2, cards CR-0003 and CR-0005.
// (a) untouched build :4181: the first open as it is today, frames at fixed times. (b) 8 Dec proposal build :4180: a later open (the name), also with the stalled check's words under it.
import { test } from "@playwright/test";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s001/open"; fs.mkdirSync(OUT, { recursive: true }); const F = `${OUT}/facts2.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (browser: import("@playwright/test").Browser, port: number) => browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: `http://localhost:${port}`, isMobile: true, hasTouch: true });
test("as it is: first open, frames at fixed times", async ({ browser }) => {
  const { signinSetup } = await import("/home/claude/work/app-asis/tests/e2e/signin-steps");
  const context = await ctx(browser, 4181); const page = await context.newPage(); await signinSetup(context, page, { size: { width: 412, height: 915 } });
  await page.goto("/customer/"); await page.waitForSelector(".ui-welcome", { timeout: 15000 }); await page.waitForTimeout(300);
  facts.asis = await page.evaluate(() => document.getAnimations().map((a) => { const t = (a.effect as KeyframeEffect).getComputedTiming(); return { name: (a as CSSAnimation).animationName, duration: t.duration, iterations: t.iterations === Infinity ? "for ever" : t.iterations }; }));
  await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
  for (const t of [400, 1100, 2000, 2800, 3500, 4350, 4960, 5600]) {
    await page.evaluate((ms) => document.getAnimations().forEach((a) => { a.currentTime = ms; }), t); await page.waitForTimeout(120);
    await page.screenshot({ path: `${OUT}/C-${String(t).padStart(4, "0")}.png` });
  }
  save(); await context.close();
});
test("8 Dec build: a later open, the name; and the stalled check under it", async ({ browser }) => {
  const { setup } = await import("/home/claude/src_zip/GoServe-main/app/tests/e2e/helpers");
  const context = await ctx(browser, 4180); const page = await context.newPage(); await setup(context, page, [], { pin: "110016" });
  await page.addInitScript(() => localStorage.setItem("gs_intro_seen", "1"));
  await page.route("**/auth/v1/user*", async () => { await new Promise(() => {}); });
  await page.goto("/customer/"); await page.waitForSelector(".ui-start .ui-lockup", { timeout: 15000 });
  facts.start = await page.evaluate(() => { const l = document.querySelector(".ui-start .ui-lockup")!; const r = l.getBoundingClientRect(); const a = document.getAnimations().map((x) => { const t = (x.effect as KeyframeEffect).getComputedTiming(); return { name: (x as CSSAnimation).animationName, duration: t.duration, easing: t.easing }; });
    return { lockup: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], anims: a }; });
  await page.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 175; })); await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/S-half.png` });
  await page.evaluate(() => document.getAnimations().forEach((a) => { a.currentTime = 350; })); await page.waitForTimeout(100); await page.screenshot({ path: `${OUT}/S-full.png` });
  await page.evaluate(() => { const r = document.querySelector(".ui-start .ui-lockup")!.getBoundingClientRect();
    const b = document.createElement("div"); b.setAttribute("role", "alert");
    b.style.cssText = `position:fixed;left:0;right:0;top:${Math.round(r.bottom + 28)}px;z-index:6;display:flex;flex-direction:column;align-items:center;gap:20px;padding:0 28px;text-align:center;color:var(--md-on-surface)`;
    b.innerHTML = '<div><p class="ui-offline-title">This is taking longer than usual.</p><p class="ui-offline-line">Check your network, then try again.</p></div><button type="button" class="ui-btn ghost">Try again</button>'; document.body.appendChild(b); });
  await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/S-stalled.png` });
  save(); await context.close();
});
