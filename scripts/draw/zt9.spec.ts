// SCREEN-001, the five open labels of QA 2 (17, 18, 21, 22, 23): pictures of today and of each proposal (owner, 22 Dec: "unki updated screens banao").
// Today: the live build (main 1cbb9fa, served on :4180). Proposed: the same build, changed only for the picture (a dashed box, one number in the
// bundle, a moved alert, the no-internet screen). Nothing in the app is changed.
import { nb, busy } from "./nightb";
import { test, type Browser, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { ONE } from "./storylib";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/s001p"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser, size: { width: number; height: number }) => b.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const seenIntro = (c: BrowserContext) => c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
const shot = (page: Page, name: string) => nb(page).then(() => page.screenshot({ path: `${OUT}/${name}.png` }));
const at = async (page: Page, ms: number) => { await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms); await page.waitForTimeout(90); };
// a dashed box of the given height, centred on the element: the touch area
const box = (page: Page, sel: string, h: number) => page.evaluate(([sel, h]) => {
  const e = document.querySelector(sel as string)!; const r = e.getBoundingClientRect(); const d = document.createElement("div");
  d.style.cssText = `position:fixed;left:${r.left - 2}px;top:${r.top + r.height / 2 - (h as number) / 2}px;width:${r.width + 4}px;height:${h}px;border:2px dashed #7A3B20;box-sizing:border-box;pointer-events:none;z-index:99`;
  document.body.append(d); return [Math.round(r.width), Math.round(r.height)];
}, [sel, h] as const);
const stalled = async (b: Browser, size: { width: number; height: number }) => {
  const c = await ctx(b, size); await seenIntro(c); const page = await c.newPage(); await setup(c, page);
  await c.route("**/auth/v1/user*", async () => { await new Promise(() => undefined); });
  await page.goto("/customer/"); await page.getByText("This is taking longer than usual.", { exact: true }).waitFor({ timeout: 10000 }); await page.waitForTimeout(700);
  return { c, page };
};

const white = (page: Page) => page.addStyleTag({ content: ONE + ` .ui-start, .ui-start *:not(.ui-btn):not(img):not(svg) { background-color: transparent } .ui-start, .ui-offline, .ui-empty-screen, section { background-color: var(--st-page) !important } .ui-btn.big { background: var(--st-main) !important; color: var(--st-ink) !important }` });
test("stall", async ({ browser }) => { const { c, page } = await stalled(browser, { width: 412, height: 915 }); await white(page); await page.waitForTimeout(200); console.log("KM", JSON.stringify(await box(page, ".ui-start-more .ui-btn", 48))); await page.screenshot({ path: "/home/claude/work/review/zt/stall-d.png" }); await c.close(); });
for (const nt of [false, true]) test("nonet " + nt, async ({ browser }) => { const c = await ctx(browser, { width: 412, height: 915 }); await seenIntro(c); if (nt) await c.addInitScript(() => localStorage.setItem("gs-theme", "night")); const page = await c.newPage(); await setup(c, page); await page.goto("/customer/"); await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }).catch(() => undefined); await c.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected")); await page.reload(); await page.getByText("Could not connect to the internet.", { exact: true }).waitFor({ timeout: 10000 }); await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }); await white(page); await page.waitForTimeout(500); await page.addStyleTag({ content: "html:not([data-theme=night]) .nb-one { background: #45654E !important; color: #fff !important; border-color: #45654E !important } html[data-theme=night] .nb-one { background: #FFDE59 !important; color: #263528 !important; border-color: #FFDE59 !important }" }); await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Try again/.test(b.textContent || ""))!.classList.add("nb-one")); await page.waitForTimeout(250); await page.screenshot({ path: `/home/claude/work/review/zt/nonet-${nt ? "n" : "d"}.png` }); await c.close(); });
