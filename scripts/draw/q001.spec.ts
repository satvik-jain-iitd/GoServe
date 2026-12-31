// QA 2 (owner, 10 Dec): the BUILT app (audit-fixes 8028c40, served on :4180), SCREEN-001 Loading, from the start.
// Every state of the screen, both phone sizes, Day and Night, frames at fixed times; measurements beside each picture.
import { test, type Browser, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/q001"; const F = `${OUT}/facts.json`;
const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const SIZES = [{ width: 360, height: 640 }, { width: 412, height: 915 }];
const ctx = (b: Browser, size: { width: number; height: number }, opts: { night?: boolean; reduce?: boolean } = {}) => b.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true, reducedMotion: opts.reduce ? "reduce" : "no-preference" });
const night = (c: BrowserContext) => c.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
const seenIntro = (c: BrowserContext) => c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
const tag = (s: { width: number }, n?: boolean) => `${s.width}-${n ? "night" : "day"}`;
// what the eye reads: words, their colours and the colour behind, sizes of every tap target, the name's box
const measure = (page: Page) => page.evaluate(() => {
  const rgb = (s: string) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a: number[], b: number[]) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
  const behind = (e: Element | null): number[] => { for (let a = e; a; a = a.parentElement) { const c = rgb(getComputedStyle(a).backgroundColor); if (c.length && (c[3] ?? 1) > 0.01) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
  const vis = (e: Element) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.05 && r.width > 1 && r.height > 1 && r.top < innerHeight; };
  const texts = [...document.querySelectorAll("body *")].filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect();
    return { t: (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 70), el: e.tagName.toLowerCase() + (typeof (e as HTMLElement).className === "string" && (e as HTMLElement).className ? "." + (e as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join(".") : ""), size: s.fontSize, weight: s.fontWeight, family: s.fontFamily.split(",")[0], color: s.color, contrast: ratio(rgb(s.color), behind(e)), rect: [r.x, r.y, r.width, r.height].map(Math.round) }; });
  const taps = [...document.querySelectorAll("button, a, [role=button], input")].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || (e as HTMLElement).getAttribute("aria-label") || "").trim().slice(0, 40), rect: [r.x, r.y, r.width, r.height].map(Math.round), edge: getComputedStyle(e).borderTopColor, fill: getComputedStyle(e).backgroundColor }; });
  const name = document.querySelector(".ui-start .ui-lockup"); const nr = name?.getBoundingClientRect();
  const anims = document.getAnimations().map((a) => { const t = (a.effect as KeyframeEffect).getComputedTiming(); return { name: (a as CSSAnimation).animationName, dur: t.duration, delay: t.delay, easing: (a.effect as KeyframeEffect).getTiming().easing, el: ((a.effect as KeyframeEffect).target as Element | null)?.className?.toString().slice(0, 40) }; });
  return { vw: innerWidth, vh: innerHeight, page: getComputedStyle(document.body).backgroundColor, theme: document.documentElement.getAttribute("data-theme"), name: nr ? [nr.x, nr.y, nr.width, nr.height].map((v) => Math.round(v * 10) / 10) : null, texts, taps, anims, roles: [...document.querySelectorAll("[role=alert],[role=status],[aria-live]")].map((e) => `${e.getAttribute("role") ?? "live"}: ${(e.textContent || "").trim().slice(0, 60)}`), title: document.title };
});
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
const at = async (page: Page, ms: number) => { await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms); await page.waitForTimeout(90); };

for (const size of SIZES) for (const n of [false, true]) {
  test(`later open ${tag(size, n)}: the name, its fade out over the menu, the menu`, async ({ browser }) => {
    const c = await ctx(browser, size); if (n) await night(c); await seenIntro(c); const page = await c.newPage(); await setup(c, page);
    let release!: () => void; const held = new Promise<void>((r) => { release = r; });
    await c.route("**/auth/v1/user*", async (r) => { await held; return r.fallback(); });
    await page.goto("/customer/"); await page.waitForSelector(".ui-start.named", { timeout: 10000 });
    for (const t of [0, 120, 240, 400]) { await at(page, t); await shot(page, `later-${tag(size, n)}-t${t}`); }
    facts[`later-${tag(size, n)}`] = await measure(page);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    const t0 = Date.now(); release();
    await page.waitForSelector(".ui-start.out", { timeout: 10000 }); await at(page, 125); await shot(page, `later-${tag(size, n)}-out-half`);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    await page.waitForSelector(".ui-start", { state: "detached", timeout: 10000 }); const gone = Date.now() - t0; await page.waitForTimeout(500);
    await shot(page, `later-${tag(size, n)}-after`); facts[`later-${tag(size, n)}-after`] = { ...(await measure(page)), goneAfterReleaseMs: gone };
    save(); await c.close();
  });
  test(`stalled check ${tag(size, n)}: words and Try again after 4 s`, async ({ browser }) => {
    const c = await ctx(browser, size); if (n) await night(c); await seenIntro(c); const page = await c.newPage(); await setup(c, page);
    await c.route("**/auth/v1/user*", async () => { await new Promise(() => undefined); });
    await page.goto("/customer/"); await page.waitForSelector(".ui-start.named"); const t0 = Date.now();
    await page.waitForSelector(".ui-start-more", { timeout: 10000 }); const after = Date.now() - t0; await page.waitForTimeout(600);
    await shot(page, `stall-${tag(size, n)}`); facts[`stall-${tag(size, n)}`] = { ...(await measure(page)), wordsAfterMs: after };
    save(); await c.close();
  });
  test(`no network at open ${tag(size, n)}: a saved sign-in, then no network`, async ({ browser }) => {
    const c = await ctx(browser, size); if (n) await night(c); await seenIntro(c); const page = await c.newPage(); await setup(c, page);
    await page.goto("/customer/"); await page.waitForSelector(".ui-start", { state: "detached", timeout: 10000 });
    await c.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected")); await page.reload();
    await page.getByText("Could not connect to the internet.", { exact: true }).waitFor({ timeout: 10000 }); await page.waitForTimeout(600);
    await shot(page, `offline-${tag(size, n)}`); facts[`offline-${tag(size, n)}`] = await measure(page);
    save(); await c.close();
  });
  test(`no network, no sign-in ${tag(size, n)}`, async ({ browser }) => {
    const c = await ctx(browser, size); if (n) await night(c); await seenIntro(c); const page = await c.newPage(); await signinSetup(c, page, { size });
    await c.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected"));
    await page.goto("/customer/"); await page.waitForTimeout(3500);
    await shot(page, `nonet-${tag(size, n)}`); facts[`nonet-${tag(size, n)}`] = await measure(page);
    save(); await c.close();
  });
}
for (const size of SIZES) test(`first open ${size.width}: frames at fixed times`, async ({ browser }) => {
  const c = await ctx(browser, size); const page = await c.newPage(); await signinSetup(c, page, { size, intro: true });
  await page.goto("/customer/"); await page.waitForSelector('main.ui-welcome[data-intro="play"]', { timeout: 15000 }); await page.waitForTimeout(60);
  facts[`first-${size.width}-anims`] = await measure(page);
  for (const t of [0, 200, 400, 700, 1100, 2000, 2800, 3500, 4350, 4960, 6000]) { await at(page, t); await shot(page, `first-${size.width}-t${String(t).padStart(4, "0")}`); }
  facts[`first-${size.width}-end`] = await measure(page);
  save(); await c.close();
});
test("first open 412: pictures 2 s late, and over 3 s late", async ({ browser }) => {
  for (const [late, name] of [[2000, "late2"], [4500, "late45"]] as const) {
    const size = SIZES[1]; const c = await ctx(browser, size); const page = await c.newPage(); await signinSetup(c, page, { size, intro: true });
    await c.route("**/brand/thali/*.png", async (r) => { await new Promise((ok) => setTimeout(ok, late)); return r.fallback(); });
    const t0 = Date.now(); await page.goto("/customer/");
    for (const t of [600, 1500, 2600, 3300, 4000, 6500]) { const w = t - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); await shot(page, `first-${name}-${t}`); }
    facts[`first-${name}`] = await measure(page); save(); await c.close();
  }
});
test("reduce motion 412: later open and first open", async ({ browser }) => {
  const size = SIZES[1];
  let c = await ctx(browser, size, { reduce: true }); await seenIntro(c); let page = await c.newPage(); await setup(c, page);
  await c.route("**/auth/v1/user*", async () => { await new Promise(() => undefined); });
  await page.goto("/customer/"); await page.waitForSelector(".ui-start.named"); facts["reduce-later"] = await measure(page); await page.waitForTimeout(300); await shot(page, "reduce-later"); await c.close();
  c = await ctx(browser, size, { reduce: true }); page = await c.newPage(); await signinSetup(c, page, { size, intro: true });
  await page.goto("/customer/"); await page.waitForTimeout(1200); await shot(page, "reduce-first"); facts["reduce-first"] = await measure(page); save(); await c.close();
});
