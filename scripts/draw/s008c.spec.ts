// SCREEN-008, proposed changes (cards CR-0032 to CR-0035, and CR-0027's pin): expected pictures, simulated on the BUILT app (:4180), for the picture only. Not part of the repo.
import { test, type Page, type BrowserContext, type Browser, type Route } from "@playwright/test";
import { setup, phoneLoc, type Loc } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s008/exp"; fs.mkdirSync(OUT, { recursive: true });
type Opt = { w?: number; h?: number; night?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const NOMI = { address: { road: "Lajpat Nagar II", city: "New Delhi", state: "Delhi", postcode: "110016", country: "India" } };
async function open(context: BrowserContext, page: Page, o: Opt = {}, loc?: Loc) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await setup(context, page, [], { pin: null });
  await context.route("https://nominatim.openstreetmap.org/reverse**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(NOMI) }));
  if (loc) await phoneLoc(page, loc);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
const BUSY = `.ui-btn.is-busy { position: relative; overflow: hidden; }
.ui-btn.is-busy:disabled { background: var(--md-primary); color: var(--md-on-primary); opacity: 1; }
.ui-busy-bar { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; border-radius: 0 3px 3px 0; animation: ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes ui-busy-fill { to { width: 90%; } }`;
const REST = "opacity:.5;pointer-events:none";
const bar = (page: Page, ms: number) => page.evaluate((t) => { for (const a of document.querySelector(".ui-busy-bar")!.getAnimations()) { a.pause(); a.currentTime = t; } }, ms);
const busy = (page: Page, words?: string) => page.evaluate((w) => { const [a, b] = [...document.querySelectorAll<HTMLButtonElement>(".ui-slip-body > button")]; a.style.cssText = "opacity:.5;pointer-events:none"; if (w) b.textContent = w; b.classList.add("is-busy"); const s = document.createElement("span"); s.className = "ui-busy-bar"; b.append(s); }, words ?? null);
async function saveFirst(page: Page) {
  await page.getByRole("button", { name: "Use my current location" }).click();
  const confirm = page.getByRole("button", { name: "Confirm & proceed" }); await confirm.waitFor(); await page.waitForTimeout(600); await confirm.click();
  await page.getByLabel("House, street, colony, ward").fill("B-12, ground floor"); await page.getByRole("button", { name: "Save address" }).click();
}

test("probe: the place arrives late, after Search was tapped", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage();
  await context.addInitScript(() => { Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: "granted" }) }, configurable: true });
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (ok: (x: unknown) => void) => { setTimeout(() => ok({ coords: { latitude: 28.5677, longitude: 77.2432, accuracy: 20 } }), 2500); } } }); });
  await open(context, page);
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.waitForTimeout(300);
  const see = () => page.evaluate(() => ({ h: [...document.querySelectorAll("h1,h2")].map((h) => (h.textContent || "").trim()).filter(Boolean).slice(0, 3), buttons: [...document.querySelectorAll("button")].map((x) => (x.textContent || "").trim()).filter(Boolean).slice(0, 5), field: (document.activeElement as HTMLInputElement)?.placeholder || document.activeElement?.tagName }));
  await page.getByRole("button", { name: "Search for my address" }).click(); await page.waitForTimeout(700); const inSearch = await see();
  await page.waitForTimeout(3000); const later = await see(); await shot(page, "probe-late");
  fs.writeFileSync(`${OUT}/probe-late.json`, JSON.stringify({ inSearch, later })); await context.close();
});

test("CR-0032 finding you: the words, the fill and the bar", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "granted", pos: "never" });
  await page.addStyleTag({ content: BUSY }); await page.getByRole("button", { name: "Use my current location" }).click(); await page.waitForTimeout(300);
  await shot(page, "c32-cur"); await busy(page, "Use my current location"); await bar(page, 600); await page.waitForTimeout(120); await shot(page, "c32-exp"); await context.close();
});

test("CR-0033 no internet, Try again: the step stays", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } });
  await page.route("https://test.supabase.co/rest/v1/kitchens**", (route: Route) => route.abort("internetdisconnected"));
  await saveFirst(page); await page.locator(".ui-loc-note").waitFor({ timeout: 20000 }); await page.waitForTimeout(400);
  await page.addStyleTag({ content: BUSY }); await busy(page); await bar(page, 600); await page.waitForTimeout(120); await shot(page, "c33-exp"); await context.close();
});

// CR-0034, improved on the owner's comment (10 Dec, "improve ui for this"): no box. The false promise in the line under the title is replaced by the stall sentence;
// the instruction sits right above a filled Try again, as the "later" line does on SCREEN-007. Only parts this slip family already has.
for (const [name, o] of [["c34", {}], ["c34-small", { w: 360, h: 640 }]] as const)
  test(`CR-0034 finding your kitchen hangs: improved ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } });
    await page.route("https://test.supabase.co/rest/v1/kitchens**", async () => { await new Promise(() => undefined); });
    await saveFirst(page); await page.getByRole("heading", { name: "Finding your kitchen" }).waitFor(); await page.waitForTimeout(900); await shot(page, `${name}-cur`);
    await page.evaluate(() => { const why = document.querySelector(".ui-slip-why")!; why.innerHTML = "Your address is saved. <br>This is taking longer than usual.";
      const body = document.querySelector(".ui-slip-body")!; const p = document.createElement("p"); p.className = "ui-slip-later ui-push"; p.setAttribute("role", "status"); p.textContent = "Check your network, then try again.";
      const b = document.createElement("button"); b.type = "button"; b.className = "ui-btn big"; b.textContent = "Try again"; body.append(p, b);
      if (innerHeight < 700) (document.querySelector(".ui-lane") as HTMLElement).style.display = "none";   // a short phone: the rider is left out in this state, as on the ask step
    });
    await page.waitForTimeout(200); await shot(page, `${name}-exp`);
    fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(await page.evaluate(() => { const r = (s: string) => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === "none") return null; const x = e.getBoundingClientRect(); return [Math.round(x.x), Math.round(x.y), Math.round(x.width), Math.round(x.height)]; };
      const root = document.querySelector("section.ui-landing") as HTMLElement; return { why: r(".ui-slip-why"), pin: r(".ui-pinbadge"), lane: r(".ui-lane"), later: r(".ui-slip-later"), button: r(".ui-slip-body > button"), slip: r(".ui-slip"), scroll: [root.clientHeight, root.scrollHeight] }; })));
    await context.close();
  });

test("CR-0035 360 x 780, blocked: the pin is left out with the box", async ({ browser }) => {
  const context = await ctx(browser, { w: 360, h: 780 }); const page = await context.newPage(); await open(context, page, { w: 360, h: 780 }, { perm: "denied", pos: 1 });
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.locator(".ui-loc-note").waitFor(); await page.waitForTimeout(300); await shot(page, "c35-cur");
  await page.addStyleTag({ content: `.ui-landing .ui-slip-body:has(.ui-loc-note) > .ui-hero-abs { display: none; }` }); await page.waitForTimeout(150); await shot(page, "c35-exp"); await context.close();
});

test("CR-0027 on this step: the pin in Night", async ({ browser }) => {
  const context = await ctx(browser, { night: true }); const page = await context.newPage(); await open(context, page, { night: true }, { perm: "denied", pos: 1 });
  await shot(page, "c27p-cur"); await page.addStyleTag({ content: `[data-theme="night"] .ui-pinbadge { color: #263528; }` }); await page.waitForTimeout(150); await shot(page, "c27p-exp"); await context.close();
});
