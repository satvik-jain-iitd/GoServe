// SCREEN-009 Pin map: pictures and measured facts from the BUILT app (branch audit-fixes b4f2241, served on :4180). Not part of the repo.
// The map's own tiles are one grey pixel here (the test server): the look of the real map needs a phone.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s009"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean; allow?: boolean; geocode?: object; serve?: object };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64");
const GEO = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
async function open(context: BrowserContext, page: Page, o: Opt = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const net = await setup(context, page, [], { pin: null });
  net.state.geocode = o.geocode ?? GEO; if (o.serve) net.state.serve = o.serve;
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: TILE }));
  if (o.allow !== false) { await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 }); }
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.waitForTimeout(1400);
  if (o.allow !== false) { await page.getByRole("button", { name: "Use my current location" }).click(); await page.getByRole("button", { name: "Confirm & proceed" }).waitFor(); }
  return net;
}
const rest = async (page: Page) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500); };
const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] | null => { for (let n: Element | null = e; n && n !== document.body; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return null; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const hex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const vis = (e: Element) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.05 && r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight; };
  const items: Record<string, unknown>[] = [];
  for (const e of document.querySelectorAll("button, input, p, span, h1, h2, h3, b, a, div, label")) {
    if (!vis(e) || e.closest(".leaflet-tile-pane, .maplibregl-canvas-container")) continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim()).map((n) => n.textContent!.trim()).join(" ");
    const isCtl = e.tagName === "BUTTON" || e.tagName === "INPUT";
    if (!own && !isCtl) continue;
    const cs = getComputedStyle(e); const bg = bgOf(e); const col = rgb(cs.color)!.c;
    items.push({ t: (own || (e as HTMLInputElement).placeholder || e.getAttribute("aria-label") || (e.textContent || "").trim()).slice(0, 70), tag: e.tagName.toLowerCase(), cls: (e.getAttribute("class") || "").split(/\s+/).slice(0, 3).join("."), box: box(e), size: cs.fontSize, w: cs.fontWeight, color: hex(col), on: bg ? hex(bg) : "map", contrast: bg ? ratio(col, bg) : null, off: (e as HTMLButtonElement).disabled || undefined, label: e.getAttribute("aria-label") || undefined });
  }
  const q = (s: string) => document.querySelector(s); const b = (s: string) => { const e = q(s); return e && vis(e) ? box(e) : null; };
  return { viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, items: items.slice(0, 45), map: b('[role="application"]'), dot: b(".gs-here-dot"),
    scrollY: [document.documentElement.clientHeight, document.documentElement.scrollHeight], focused: (document.activeElement?.getAttribute("aria-label") || document.activeElement?.tagName),
    live: [...document.querySelectorAll('[role="status"],[role="alert"]')].filter(vis).map((e) => e.getAttribute("role") + ": " + (e.textContent || "").trim().slice(0, 90)).filter((s) => !/: $/.test(s)),
    dialogs: [...document.querySelectorAll('[role="dialog"]')].filter(vis).map((e) => e.getAttribute("aria-label")) };
});
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
const dragMap = async (page: Page, hold = false) => { const m = (await page.getByRole("application", { name: "Map" }).boundingBox())!; await page.mouse.move(m.x + m.width / 2, m.y + 220); await page.mouse.down(); await page.mouse.move(m.x + m.width / 2 + 120, m.y + 290, { steps: 8 }); if (!hold) await page.mouse.up(); };

test("opens at the phone, then rests", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const net = await open(context, page);
  await page.waitForTimeout(120); await shot(page, "009-open-0120"); facts.open = await measure(page);
  await rest(page); await shot(page, "009-rest"); facts.rest = await measure(page); facts.restCalls = { serve: net.calls.serve?.length, geocode: (net.calls as unknown as { geocode?: unknown[] }).geocode?.length };
  facts.tree = (await page.locator("body").ariaSnapshot()).slice(0, 1500);
  const order: string[] = []; for (let i = 0; i < 6; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || document.activeElement?.tagName || "").trim().slice(0, 30))); } facts.tabOrder = order;
  save(); await context.close();
});
test("drag, hold, let go", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const net = await open(context, page); await rest(page);
  const n0 = net.calls.serve?.length ?? 0; await dragMap(page, true); await page.waitForTimeout(150); await shot(page, "009-dragging"); facts.dragging = await measure(page);
  const t0 = Date.now(); await page.mouse.up(); await page.getByRole("button", { name: "Confirm & proceed" }).isEnabled(); let ms = -1;
  for (let i = 0; i < 40; i++) { const cf = page.getByRole("button", { name: "Confirm & proceed" }); if ((await cf.count()) && (await cf.isEnabled())) { ms = Date.now() - t0; break; } await page.waitForTimeout(50); }
  await page.waitForTimeout(800); facts.afterDrag = { ...(await measure(page)), confirmBackAfterMs: ms, serveCalls: (net.calls.serve?.length ?? 0) - n0 }; await shot(page, "009-after-drag"); save(); await context.close();
});
test("Confirm, then Change", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await rest(page);
  const t0 = Date.now(); await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.getByRole("dialog", { name: "Address details" }).waitFor(); const ms = Date.now() - t0; await page.waitForTimeout(500); await shot(page, "009-details");
  await page.getByRole("button", { name: "Change" }).click(); await page.waitForTimeout(700); facts.afterChange = { ...(await measure(page)), detailsAfterMs: ms }; await shot(page, "009-after-change"); save(); await context.close();
});
test("not in our area, far from the phone", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { serve: { status: 200, body: { ok: true, serviceable: false, kitchens: [] } } }); await rest(page);
  facts.farRest = await measure(page); await shot(page, "009-far-rest");
  await context.setGeolocation({ latitude: 29.5377, longitude: 77.2532 }); await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.getByText("Not in our area yet").waitFor({ timeout: 8000 }).catch(() => undefined); await page.waitForTimeout(600);
  facts.far = await measure(page); await shot(page, "009-far"); save(); await context.close();
});
test("the address cannot be read", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { geocode: { status: 503, body: { ok: false } } }); await rest(page);
  await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.getByRole("dialog", { name: "Address details" }).waitFor(); await page.getByRole("button", { name: "Change" }).click(); await page.waitForTimeout(700);
  facts.noAddress = await measure(page); await shot(page, "009-no-address"); save(); await context.close();
});
test("the place cannot be checked", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const net = await setup(context, page, [], { pin: null }); net.state.geocode = GEO; net.state.serve = { status: 503, body: { ok: false } };
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: TILE })); await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor(); await page.waitForTimeout(1400); await page.getByRole("button", { name: "Use my current location" }).click(); await page.getByRole("application", { name: "Map" }).waitFor(); await rest(page);
  facts.noCheckRest = await measure(page); await shot(page, "009-no-check-rest");
  const cf = page.getByRole("button", { name: "Confirm & proceed" }); if ((await cf.count()) && (await cf.isEnabled())) { await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.waitForTimeout(1500); }
  facts.noCheck = await measure(page); await shot(page, "009-no-check");
  const again = page.getByRole("button", { name: "Try again" }); if (await again.count()) { const n0 = net.calls.serve?.length ?? 0; await again.first().click(); await page.waitForTimeout(400); await shot(page, "009-no-check-again"); await page.waitForTimeout(1500); facts.noCheckAgain = { ...(await measure(page)), serveCalls: (net.calls.serve?.length ?? 0) - n0 }; }
  save(); await context.close();
});
test("Current Location, with and without the phone's place", async ({ browser }) => {
  { const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await rest(page); await dragMap(page); await page.waitForTimeout(900);
    await page.getByRole("button", { name: "Current Location" }).click(); await page.waitForTimeout(1200); facts.hereAllowed = await measure(page); await shot(page, "009-here-allowed"); await context.close(); }
  { const context = await ctx(browser); const page = await context.newPage(); await open(context, page, { allow: false });
    await page.getByRole("button", { name: "Search for my address" }).click(); await page.waitForTimeout(900); facts.searchFrom008 = await measure(page); await shot(page, "009-search-from-008");
    await page.goBack().catch(() => undefined); await page.waitForTimeout(1200); facts.guessed = await measure(page); await shot(page, "009-guessed");
    if (await page.getByRole("button", { name: "Current Location" }).count()) { await page.getByRole("button", { name: "Current Location" }).click(); await page.waitForTimeout(1500); facts.hereBlocked = await measure(page); await shot(page, "009-here-blocked"); }
    if (await page.getByRole("button", { name: "Back" }).count()) { await page.getByRole("button", { name: "Back" }).click(); await page.waitForTimeout(800); facts.backFromGuessed = (await measure(page)).items.map((i) => i.t).slice(0, 6); }
    await context.close(); }
  save();
});
test("the search field and the back button on the map", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await rest(page);
  await page.getByRole("button", { name: "Search an area or address" }).or(page.getByLabel("Search an area or address")).first().click(); await page.waitForTimeout(900); facts.searchFromMap = await measure(page); await shot(page, "009-search-from-map");
  await page.goBack().catch(() => undefined); await page.waitForTimeout(900); facts.backFromSearch = (await measure(page)).items.map((i) => i.t).slice(0, 8);
  if (await page.getByRole("button", { name: "Back" }).count()) { await page.getByRole("button", { name: "Back" }).first().click(); await page.waitForTimeout(900); facts.backButton = (await measure(page)).items.map((i) => i.t).slice(0, 6); }
  save(); await context.close();
});
for (const [name, o] of [["night", { night: true }], ["360x640", { w: 360, h: 640 }], ["320x568", { w: 320, h: 568 }], ["side-844x390", { w: 844, h: 390 }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt); await rest(page);
    facts[name] = await measure(page); await shot(page, `009-${name}`); save(); await context.close();
  });
