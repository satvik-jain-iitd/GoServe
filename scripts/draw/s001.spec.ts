// SCREEN-001 Loading: pictures and measured facts from the untouched build.
import { test, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "/home/claude/work/app-asis/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s001"; const facts: Record<string, unknown> = fs.existsSync(`${OUT}/facts.json`) ? JSON.parse(fs.readFileSync(`${OUT}/facts.json`, "utf8")) : {};
const save = () => fs.writeFileSync(`${OUT}/facts.json`, JSON.stringify(facts, null, 1));
const hold = async (context: BrowserContext, page: Page) => {   // hold the app-start wait: the sign-in read answers late
  const net = await setup(context, page, [], { pin: "110016" });
  await page.route("**/auth/v1/user*", async (r) => { await new Promise((res) => setTimeout(res, 20000)); await r.fallback(); });
  return net;
};
const read = (page: Page) => page.evaluate(() => {
  const w = document.querySelector<HTMLElement>(".ui-wait"); if (!w) return null;
  const cs = (e: Element | null, p: string) => (e ? getComputedStyle(e).getPropertyValue(p) : "");
  const track = w.querySelector(".ui-wait-ring circle:not(.ui-wait-arc)"), arc = w.querySelector(".ui-wait-arc"), pin = w.querySelector(".ui-wait-pin path"), ring = w.querySelector(".ui-wait-ring")!.getBoundingClientRect(), p = w.querySelector(".ui-wait-pin")!.getBoundingClientRect();
  return { of: w.dataset.of ?? null, role: w.getAttribute("role"), label: w.getAttribute("aria-label"), words: (w.textContent || "").trim(), page: cs(w, "background-color"), track: cs(track, "stroke"), arc: cs(arc, "stroke"), pin: cs(pin, "fill"),
    ring: [Math.round(ring.x), Math.round(ring.y), Math.round(ring.width), Math.round(ring.height)], pinBox: [Math.round(p.x), Math.round(p.y), Math.round(p.width), Math.round(p.height)], theme: document.documentElement.dataset.theme,
    animations: document.getAnimations().map((a) => { const t = (a.effect as KeyframeEffect).getComputedTiming(); return { name: (a as CSSAnimation).animationName, duration: t.duration, iterations: t.iterations === Infinity ? "for ever" : t.iterations, easing: t.easing, state: a.playState }; }) };
});
const seek = (page: Page, ms: number) => page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms);
for (const [name, w, h, night, reduce] of [["day-412", 412, 915, false, false], ["night-412", 412, 915, true, false], ["day-360", 360, 780, false, false], ["day-390", 390, 844, false, false], ["reduced-412", 412, 915, false, true]] as const) {
  test(name, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", reducedMotion: reduce ? "reduce" : "no-preference" });
    const page = await context.newPage();
    if (night) await page.addInitScript(() => localStorage.setItem("gs-theme", "night"));
    await hold(context, page); await page.goto("/customer/"); await page.waitForSelector(".ui-wait", { timeout: 15000 }); await page.waitForTimeout(500);
    facts[name] = await read(page);
    for (const t of name === "day-412" ? [0, 250, 500, 750] : name === "reduced-412" ? [0, 1000] : [0]) { await seek(page, t); await page.waitForTimeout(60); await page.screenshot({ path: `${OUT}/${name}-t${t}.png` }); }
    save(); await context.close();
  });
}
test("start timeline, five cold opens", async ({ browser }) => {
  const runs: object[] = [];
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181" });
    const page = await context.newPage(); const net = await setup(context, page, [], {}); net.state.anonymous = true as never;
    await page.addInitScript(() => { const m: Record<string, number> = {}; (window as never as { __m: object }).__m = m;
      const tick = () => { const now = performance.now(); const w = document.querySelector(".ui-wait"); if (w && m.waitIn === undefined) m.waitIn = now; if (!w && m.waitIn !== undefined && m.waitOut === undefined) m.waitOut = now;
        if (m.next === undefined && !w && document.querySelector(".ui-slip, .ui-head, h1, h2")) m.next = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await page.goto("/customer/"); await page.waitForTimeout(2500);
    const m = await page.evaluate(() => ({ ...(window as never as { __m: Record<string, number> }).__m, heading: document.querySelector("h1, h2")?.textContent ?? null }));
    runs.push(m); await context.close();
  }
  facts.timeline = runs; save();
});
