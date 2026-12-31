// SCREEN-001, the five open labels of QA 2 (17, 18, 21, 22, 23): pictures of today and of each proposal (owner, 22 Dec: "unki updated screens banao").
// Today: the live build (main 1cbb9fa, served on :4180). Proposed: the same build, changed only for the picture (a dashed box, one number in the
// bundle, a moved alert, the no-internet screen). Nothing in the app is changed.
import { test, type Browser, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/s001p"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (b: Browser, size: { width: number; height: number }) => b.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const seenIntro = (c: BrowserContext) => c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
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

// 17: Try again, 44 px today; a 48 px touch area proposed (the button looks the same)
for (const size of [{ width: 412, height: 915 }, { width: 360, height: 640 }]) test(`17 ${size.width}`, async ({ browser }) => {
  for (const [tag, h] of [["now", 44], ["exp", 48]] as const) {
    const { c, page } = await stalled(browser, size);
    facts[`17-${size.width}-${tag}`] = await box(page, ".ui-start-more .ui-btn", h); await shot(page, `17-${size.width}-${tag}`); await c.close();
  }
  save();
});
// 18: what the page tells a screen reader, today and with the alert taken out of the Loading status
test("18", async ({ browser }) => {
  const { c, page } = await stalled(browser, { width: 412, height: 915 });
  facts["18-now"] = await page.locator("body").ariaSnapshot();
  facts["18-now-tree"] = await page.evaluate(() => { const s = document.querySelector(".ui-start")!; return { status: s.getAttribute("role"), label: s.getAttribute("aria-label"), alertInside: !!s.querySelector("[role=alert]") }; });
  await page.evaluate(() => { const s = document.querySelector(".ui-start")!; const more = s.querySelector(".ui-start-more")!; s.removeAttribute("role"); s.removeAttribute("aria-label"); s.setAttribute("aria-busy", "true"); s.parentElement!.append(more); more.setAttribute("style", "position:fixed;left:0;right:0;bottom:0;z-index:5"); });
  facts["18-exp"] = await page.locator("body").ariaSnapshot();
  save(); await c.close();
});
// 21: the first open on a short phone at 2.0 s (the thali built in the centre): today's 1.32 cap, and 70 % of the screen
for (const [tag, cap] of [["now", null], ["exp", "99"]] as const) test(`21 ${tag}`, async ({ browser }) => {
  const size = { width: 360, height: 640 }; const c = await ctx(browser, size);
  if (cap) await c.route(/\/assets\/main-.*\.js$/, async (r) => { const res = await r.fetch(); const body = (await res.text()).replace("Math.min(1.32,", `Math.min(${cap},`); await r.fulfill({ response: res, body }); });
  const page = await c.newPage(); await signinSetup(c, page, { size, intro: true });
  await page.goto("/customer/"); await page.waitForSelector('main.ui-welcome[data-intro="play"]', { timeout: 15000 }); await page.waitForTimeout(60);
  for (const t of [2000, 2800, 6000]) { await at(page, t); await shot(page, `21-${tag}-t${t}`);
    facts[`21-${tag}-t${t}`] = await page.evaluate(() => { const r = document.querySelector(".ui-thali")!.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.x), Math.round(r.y)]; }); }
  save(); await c.close();
});
// 22: the thali at the end of the intro, 412 px phone, cut out at the phone's own pixels
test("22", async ({ browser }) => {
  const size = { width: 412, height: 915 }; const c = await ctx(browser, size); const page = await c.newPage(); await signinSetup(c, page, { size, intro: true });
  await page.goto("/customer/"); await page.waitForSelector('main.ui-welcome[data-intro="play"]', { timeout: 15000 }); await page.waitForTimeout(60);
  await at(page, 2800); const r = await page.locator(".ui-thali").boundingBox();
  facts["22-box"] = r; await page.screenshot({ path: `${OUT}/22-build.png`, clip: r! });
  facts["22-img"] = await page.evaluate(() => [...document.querySelectorAll(".ui-thali img")].map((i) => [(i as HTMLImageElement).naturalWidth, (i as HTMLImageElement).naturalHeight, Math.round(i.getBoundingClientRect().width * devicePixelRatio)]));
  save(); await c.close();
});
// 23: a new phone with no network. Today: the welcome with Google only. Proposed: the no-internet screen of CR-0002.
test("23", async ({ browser }) => {
  const size = { width: 412, height: 915 };
  let c = await ctx(browser, size); await seenIntro(c); let page = await c.newPage(); await signinSetup(c, page, { size });
  await c.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected"));
  await page.goto("/customer/"); await page.waitForTimeout(6000); await shot(page, "23-now"); await c.close();
  c = await ctx(browser, size); await seenIntro(c); page = await c.newPage(); await setup(c, page); await page.goto("/customer/");
  await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }).catch(() => undefined);
  await c.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected"));
  await page.reload(); await page.getByText("Could not connect to the internet.", { exact: true }).waitFor({ timeout: 10000 });
  await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }); await page.waitForTimeout(600);
  await shot(page, "23-exp"); await c.close();
});
