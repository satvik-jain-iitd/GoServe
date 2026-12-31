// SCREEN-007, cards CR-0027 to CR-0031: expected pictures, simulated on the BUILT app (:4180), for the picture only. Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s007/exp"; fs.mkdirSync(OUT, { recursive: true });
type Opt = { w?: number; h?: number; night?: boolean; never?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, o: Opt = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await setup(context, page, [], { pin: null });
  await context.addInitScript((never) => { if (typeof Notification === "undefined") (window as unknown as { Notification: unknown }).Notification = function () {};
    Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = () => (never ? new Promise(() => undefined) : Promise.resolve("denied")); }, !!o.never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Turn on alerts" }).waitFor();
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png`, animations: "disabled" });
const BUSY = `.ui-btn.is-busy { position: relative; overflow: hidden; }
.ui-btn.is-busy:disabled { background: var(--md-primary); color: var(--md-on-primary); opacity: 1; }
.ui-busy-bar { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; border-radius: 0 3px 3px 0; animation: ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes ui-busy-fill { to { width: 90%; } }
.rv-rest:disabled { opacity: 0.5; background: transparent; color: var(--md-primary); border: 1px solid var(--md-primary); }`;

test("CR-0027 Night: the bell in dark ink", async ({ browser }) => {
  const context = await ctx(browser, { night: true }); const page = await context.newPage(); await open(context, page, { night: true });
  await shot(page, "c27-cur");
  await page.addStyleTag({ content: `[data-theme="night"] .ui-bellbadge { color: #263528; }` }); await page.waitForTimeout(150); await shot(page, "c27-exp");
  await context.close();
});

test("CR-0028 a failed set-up says so on this step", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await page.evaluate(() => { const l = document.querySelector(".ui-slip-later") as HTMLElement; l.textContent = "Could not turn alerts on. Try again in a minute."; l.setAttribute("role", "alert"); l.style.color = "var(--md-error)"; l.style.fontSize = "14px"; });
  await page.waitForTimeout(150); await shot(page, "c28-exp"); await context.close();
});

test("CR-0029 while the phone is asked: the fill and the bar", async ({ browser }) => {
  const context = await ctx(browser, { never: true }); const page = await context.newPage(); await open(context, page, { never: true });
  await page.addStyleTag({ content: BUSY });
  await page.getByRole("button", { name: "Turn on alerts" }).click(); await page.waitForTimeout(100);
  await page.evaluate(() => { const [a, b] = [...document.querySelectorAll<HTMLButtonElement>(".ui-slip-body > button")]; a.style.cssText = "opacity:.5;background:transparent !important;color:var(--md-primary) !important;border:1px solid var(--md-primary) !important"; b.classList.add("is-busy"); const bar = document.createElement("span"); bar.className = "ui-busy-bar"; b.append(bar); });
  for (const [ms, name] of [[600, "c29-exp"], [1500, "c29-exp-15"], [2800, "c29-exp-28"]] as const) {
    await page.evaluate((t) => { for (const a of document.querySelector(".ui-busy-bar")!.getAnimations()) { a.pause(); a.currentTime = t; } }, ms); await page.waitForTimeout(120);
    await page.screenshot({ path: `${OUT}/${name}.png` });
  }
  await context.close();
});

test("CR-0030 short phone: the bell centred", async ({ browser }) => {
  const context = await ctx(browser, { w: 360, h: 640 }); const page = await context.newPage(); await open(context, page, { w: 360, h: 640 });
  await shot(page, "c30-cur");
  const top = await page.evaluate(() => { const b = (s: string) => document.querySelector(s)!.getBoundingClientRect(); const slip = b(".ui-slip"), why = b(".ui-slip-why"), later = b(".ui-slip-later"), bell = b(".ui-bellbadge"); return Math.round(why.bottom + (later.top - why.bottom - bell.height) / 2 - slip.top); });
  await page.addStyleTag({ content: `.ui-landing .ui-bellbadge.ui-hero-abs { top: ${top}px !important; }` }); await page.waitForTimeout(150); await shot(page, "c30-exp");
  fs.writeFileSync(`${OUT}/c30.json`, JSON.stringify({ top, gaps: await page.evaluate(() => { const b = (s: string) => document.querySelector(s)!.getBoundingClientRect(); return { above: Math.round(b(".ui-bellbadge").top - b(".ui-slip-why").bottom), below: Math.round(b(".ui-slip-later").top - b(".ui-bellbadge").bottom) }; }) }));
  await context.close();
});

test("CR-0031 the real words", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  await shot(page, "c31-cur");
  await page.evaluate(() => { document.querySelector(".ui-alert-sample span:last-child > span:last-child")!.textContent = "Your rider is at your door."; document.querySelector(".ui-slip-later")!.textContent = "You can turn this on later in settings."; });
  await page.waitForTimeout(150); await shot(page, "c31-exp");
  fs.writeFileSync(`${OUT}/c31.json`, JSON.stringify(await page.evaluate(() => { const b = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }; return { sample: b(".ui-alert-sample"), later: b(".ui-slip-later"), slip: b(".ui-slip") }; })));
  await context.close();
});
