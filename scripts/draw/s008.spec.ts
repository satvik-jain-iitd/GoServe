// SCREEN-008 Where does the food go?: pictures and measured facts from the BUILT app (branch audit-fixes b4f2241, served on :4180). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser, type Route } from "@playwright/test";
import { setup, phoneLoc, type Loc } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s008"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean; reduce?: boolean };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true, reducedMotion: o.reduce ? "reduce" : "no-preference" });
const NOMI = { address: { road: "Lajpat Nagar II", city: "New Delhi", state: "Delhi", postcode: "110016", country: "India" } };
async function open(context: BrowserContext, page: Page, o: Opt = {}, loc?: Loc) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await context.addInitScript(() => { const w = window as unknown as { __t: Record<string, number> }; w.__t = {}; const seen = (k: string) => { if (!(k in w.__t)) w.__t[k] = performance.now(); };
    new MutationObserver(() => { if (document.querySelector('[aria-label="Your address"]')) seen("step"); if (document.querySelector(".ui-slip-body .ui-btn.ui-arrive")) seen("buttons"); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] }); });
  await setup(context, page, [], { pin: null });
  await context.route("https://nominatim.openstreetmap.org/reverse**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(NOMI) }));
  if (loc) await phoneLoc(page, loc);
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Where does the food go?" }).waitFor();
}
const landed = async (page: Page) => { await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1300); };

const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const hex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r1(r.x), r1(r.y), r1(r.width), r1(r.height)]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2; return { words: (e.textContent || "").trim().replace(/\s+/g, " "), box: box(e), size: cs.fontSize, color: hex(rgb(cs.color)!.c), contrast: ratio(rgb(cs.color)!.c, bgOf(e)), lines: Math.round(e.getBoundingClientRect().height / lh) }; };
  const q = (s: string) => document.querySelector(s); const b = (e: Element | null) => e?.getBoundingClientRect();
  const root = q("section.ui-landing") as HTMLElement; const slip = q(".ui-slip") as HTMLElement; const pin = q(".ui-pinbadge") as HTMLElement | null;
  const lane = q(".ui-lane") as HTMLElement | null; const ride = q(".ui-ride") as HTMLElement | null; const note = q(".ui-loc-note") as HTMLElement | null;
  const btns = [...document.querySelectorAll<HTMLButtonElement>(".ui-slip-body > button")]; const why = q(".ui-slip-why");
  const pcs = pin ? getComputedStyle(pin) : null; const ncs = note ? getComputedStyle(note) : null; const laneShown = !!lane && getComputedStyle(lane).display !== "none";
  const above = btns[0] ? b(btns[0])!.top : b(slip)!.bottom;
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, scroll: { client: root.clientHeight, content: root.scrollHeight }, slip: box(slip),
    kicker: text(q(".ui-landing-head .ui-kicker")), title: text(q(".ui-slip-title")), why: text(why),
    pin: pin && pcs && getComputedStyle(pin).display !== "none" ? { box: box(pin), disc: hex(rgb(pcs.backgroundColor)!.c), icon: hex(rgb(pcs.color)!.c), iconOnDisc: ratio(rgb(pcs.color)!.c, rgb(pcs.backgroundColor)!.c) } : null,
    lane: laneShown ? { box: box(lane), ride: box(ride), cls: ride?.className, color: hex(rgb(getComputedStyle(lane!).color)!.c), onSlip: ratio(rgb(getComputedStyle(lane!).color)!.c, bgOf(slip)) } : null,
    note: note && ncs ? { role: note.getAttribute("role"), ...text(note.querySelector("span")), box: box(note), edgeOnSlip: ratio(rgb(ncs.borderTopColor)!.c, bgOf(slip)), icon: hex(rgb(getComputedStyle(note.querySelector("svg")!).color)!.c), fill: hex(rgb(ncs.backgroundColor)!.c) } : null,
    gaps: { whyToPin: pin ? r1(b(pin)!.top - b(why)!.bottom) : null, pinToLane: pin && laneShown ? r1(b(lane)!.top - b(pin)!.bottom) : null, laneToButton: laneShown ? r1(above - b(lane)!.bottom) : null,
      pinToNote: pin && note ? r1(b(note)!.top - b(pin)!.bottom) : null, noteToButton: note ? r1(above - b(note)!.bottom) : null, slipToBottom: r1(innerHeight - b(slip)!.bottom) },
    buttons: btns.map((x) => { const cs = getComputedStyle(x); const bg = rgb(cs.backgroundColor)!; const fill = bg.a > 0.99 ? bg.c : bgOf(x.parentElement); return { words: (x.textContent || "").trim(), box: box(x), disabled: x.disabled, shown: cs.visibility !== "hidden", fill: hex(fill), color: hex(rgb(cs.color)!.c), contrast: ratio(rgb(cs.color)!.c, fill), ghost: x.classList.contains("ghost") }; }),
    focused: document.activeElement?.tagName, group: q('[role="group"]')?.getAttribute("aria-label"), headings: [...document.querySelectorAll("h1,h2,h3")].map((h) => h.tagName + ": " + ((h.textContent || "").trim() || "GoServe")),
    live: [...document.querySelectorAll('[role="status"],[role="alert"]')].map((e) => e.getAttribute("role") + ": " + (e.textContent || "").trim()).filter((s) => !/: $/.test(s)),
    times: (window as unknown as { __t: Record<string, number> }).__t,
  };
});
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };
const where = (page: Page) => page.evaluate(() => ({ h: [...document.querySelectorAll("h1,h2")].map((h) => (h.textContent || "").trim()).filter(Boolean).slice(0, 3), buttons: [...document.querySelectorAll("button")].map((x) => (x.textContent || "").trim()).filter(Boolean).slice(0, 8), field: (document.activeElement as HTMLInputElement)?.placeholder || document.activeElement?.tagName }));

test("first open: two frames of the rider, then the settled screen", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  const anim = await page.evaluate(() => document.querySelector(".ui-ride")!.getAnimations().map((a) => { const t = a.effect!.getComputedTiming(); return { name: (a as CSSAnimation).animationName, delay: t.delay, duration: t.duration, end: t.endTime, iterations: t.iterations }; }));
  const at = async (ms: number) => page.evaluate((t) => { for (const a of document.querySelector(".ui-ride")!.getAnimations()) { a.pause(); a.currentTime = t; } }, ms);
  await at(150); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(120); await shot(page, "008-frame-0150"); facts.frame150 = await measure(page);
  const mid = Math.round(Number((anim.find((a) => Number.isFinite(Number(a.end))) ?? { end: 800 }).end) * 0.6); await at(mid); await page.waitForTimeout(120); await shot(page, "008-frame-mid");
  await page.evaluate(() => { for (const a of document.querySelector(".ui-ride")!.getAnimations()) { try { a.finish(); } catch { /* endless */ } a.play(); } });
  await landed(page); await shot(page, "008-settled"); facts.day = await measure(page); facts.rideAnim = { anim, mid };
  save(); await context.close();
});

test("timing on a free run: when the two buttons show", async ({ browser }) => {
  const runs: number[] = [];
  for (let i = 0; i < 3; i++) { const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await landed(page);
    const t = await page.evaluate(() => (window as unknown as { __t: Record<string, number> }).__t); runs.push(Math.round(t.buttons - t.step)); await context.close(); }
  facts.buttonsAfterMs = runs; save();
});

test("finding: the phone never answers", async ({ browser }) => {
  test.setTimeout(90000);
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "granted", pos: "never" }); await landed(page);
  const before = await measure(page); const t0 = Date.now();
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.waitForTimeout(500);
  facts.finding = { ...(await measure(page)), buttonsBefore: before.buttons.map((b) => b.box) }; await shot(page, "008-finding");
  await page.locator(".ui-loc-note").waitFor({ timeout: 60000 }).catch(() => undefined); facts.findingEndedAfterMs = Date.now() - t0; await page.waitForTimeout(300);
  facts.afterNever = await measure(page); await shot(page, "008-after-never"); save(); await context.close();
});

for (const [name, loc] of [["blocked", { perm: "denied", pos: 1 }], ["refused", { perm: "prompt", pos: 1 }], ["off", { perm: "granted", pos: 2 }], ["slow", { perm: "granted", pos: 3 }], ["old-iphone", { perm: null, pos: 1 }]] as const)
  test(`why ${name}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, loc as Loc); await landed(page);
    const before = await measure(page);
    await page.getByRole("button", { name: "Use my current location" }).click(); await page.locator(".ui-loc-note").waitFor(); await page.waitForTimeout(300);
    const m = await measure(page); facts[`why-${name}`] = { ...m, buttonsBefore: before.buttons.map((b) => b.box) }; await shot(page, `008-why-${name}`);
    if (name === "blocked") { await page.getByRole("button", { name: "Try again" }).click(); await page.waitForTimeout(400); facts["why-blocked-again"] = (await measure(page)).note; await shot(page, "008-why-blocked-again"); }
    save(); await context.close();
  });

test("where the two buttons lead", async ({ browser }) => {
  const r: Record<string, unknown> = {};
  { const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } }); await landed(page);
    const t0 = Date.now(); await page.getByRole("button", { name: "Use my current location" }).click(); await page.getByRole("button", { name: "Confirm & proceed" }).waitFor({ timeout: 15000 }); r.location = { ms: Date.now() - t0, ...(await where(page)) }; await shot(page, "008-next-map");
    await page.goBack().catch(() => undefined); await page.waitForTimeout(700); r.backFromMap = await where(page); await context.close(); }
  { const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await landed(page);
    await page.getByRole("button", { name: "Search for my address" }).click(); await page.waitForTimeout(900); r.search = await where(page); await shot(page, "008-next-search");
    await page.goBack().catch(() => undefined); await page.waitForTimeout(700); r.backFromSearch = await where(page);
    await page.reload(); await page.waitForTimeout(1500); r.afterReload = await where(page); await context.close(); }
  facts.leads = r; save();
});

async function saveFirst(page: Page) {
  await page.getByRole("button", { name: "Use my current location" }).click();
  const confirm = page.getByRole("button", { name: "Confirm & proceed" }); await confirm.waitFor(); await page.waitForTimeout(600); await confirm.click();
  await page.getByLabel("House, street, colony, ward").fill("B-12, ground floor"); await page.getByRole("button", { name: "Save address" }).click();
}
test("008c finding your kitchen, then the ride out", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } }); await landed(page);
  let go!: () => void; const gate = new Promise<void>((r) => { go = r; });
  await page.route("https://test.supabase.co/rest/v1/kitchens**", async (route: Route) => { await gate; await route.fallback(); });
  await saveFirst(page); await page.getByRole("heading", { name: "Finding your kitchen" }).waitFor(); await page.waitForTimeout(700);
  facts.kitchenWait = await measure(page); await shot(page, "008c-wait");
  const t0 = Date.now(); go(); await page.waitForTimeout(350); await shot(page, "008c-out");
  await page.getByRole("heading", { name: "Finding your kitchen" }).waitFor({ state: "detached", timeout: 10000 }); facts.kitchenLeftAfterMs = Date.now() - t0; await page.waitForTimeout(500);
  facts.afterKitchen = await where(page); save(); await context.close();
});

test("008b the kitchens cannot be read", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } }); await landed(page);
  let fail = true; let reads = 0;
  await page.route("https://test.supabase.co/rest/v1/kitchens**", async (route: Route) => { reads++; if (fail) await route.abort("internetdisconnected"); else await route.fallback(); });
  await saveFirst(page); await page.locator(".ui-loc-note").waitFor({ timeout: 15000 }); await page.waitForTimeout(400);
  facts.noNet = { ...(await measure(page)), reads }; await shot(page, "008b-no-internet");
  const n0 = reads; await page.getByRole("button", { name: "Try again" }).click(); await page.waitForTimeout(800); facts.noNetTryAgain = { reads: reads - n0, ...(await where(page)), note: (await measure(page).catch(() => null))?.note ?? null };
  fail = false; if (await page.getByRole("button", { name: "Try again" }).count()) { await page.getByRole("button", { name: "Try again" }).click(); await page.waitForTimeout(2500); }
  facts.noNetThenOk = await where(page); save(); await context.close();
});

for (const [name, o] of [["night", { night: true }], ["390x844", { w: 390, h: 844 }], ["360x780", { w: 360, h: 780 }], ["360x640", { w: 360, h: 640 }], ["320x568", { w: 320, h: 568 }], ["side-844x390", { w: 844, h: 390 }], ["reduce", { reduce: true }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt, { perm: "denied", pos: 1 }); await landed(page);
    facts[name] = await measure(page); await shot(page, `008-${name}`);
    if (["night", "360x640", "320x568", "360x780", "side-844x390"].includes(name)) { await page.getByRole("button", { name: "Use my current location" }).click(); await page.locator(".ui-loc-note").waitFor(); await page.waitForTimeout(300); facts[`${name}-why`] = await measure(page); await shot(page, `008-${name}-why`); }
    save(); await context.close();
  });

test("keys and the screen reader's order", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { perm: "denied", pos: 1 }); await landed(page);
  const order: string[] = []; for (let i = 0; i < 3; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => (document.activeElement?.tagName === "BUTTON" ? document.activeElement.textContent || "" : document.activeElement?.tagName || "").trim())); }
  const tree = await page.locator("section.ui-landing").ariaSnapshot();
  await page.getByRole("button", { name: "Use my current location" }).click(); await page.locator(".ui-loc-note").waitFor(); const tree2 = await page.locator("section.ui-landing").ariaSnapshot();
  facts.keys = { tabOrder: order, tree, treeWhy: tree2, focusAfterLine: await page.evaluate(() => (document.activeElement?.textContent || document.activeElement?.tagName || "").trim()) }; save(); await context.close();
});
