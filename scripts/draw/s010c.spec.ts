// SCREEN-010 Address details sheet: pictures and measured facts from the BUILT app (branch audit-fixes b4f2241, served on :4180). Not part of the repo.
// The map's own tiles are one grey pixel here (the test server): the look of the real map needs a phone.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s010/exp"; fs.mkdirSync(OUT, { recursive: true });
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


async function details(context: BrowserContext, page: Page, o: Opt = {}) { const net = await open(context, page, o); await rest(page); await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.getByRole("dialog", { name: "Address details" }).waitFor(); await page.waitForTimeout(700); return net; }
const sheet = (page: Page) => page.evaluate(() => { const d = document.querySelector('[role="dialog"]') as HTMLElement; const r = d.getBoundingClientRect(); const b = [...d.querySelectorAll("button")].map((x) => ({ t: (x.textContent || "").trim(), box: [Math.round(x.getBoundingClientRect().x), Math.round(x.getBoundingClientRect().y), Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)], off: x.disabled }));
  const f = [...d.querySelectorAll("input")].map((x) => { const q = x.getBoundingClientRect(); const cs = getComputedStyle(x); return { id: x.id, box: [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)], border: cs.borderTopWidth + " " + cs.borderTopColor, bg: cs.backgroundColor, size: cs.fontSize }; });
  return { sheet: [Math.round(r.y), Math.round(r.height)], scroll: [d.clientHeight, d.scrollHeight], buttons: b, fields: f, reason: (d.querySelector(".ui-reason")?.textContent || null), focus: document.activeElement?.id || document.activeElement?.tagName }; });


const box = (page: Page, sel: string) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }, sel);
test("CR-0039 cursor, CR-0040 two lines, CR-0041 chips 44", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await details(context, page);
  await shot(page, "c-cur-open");
  await page.getByLabel("House, street, colony, ward").focus(); await page.waitForTimeout(250); await shot(page, "c39-exp");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.addStyleTag({ content: `.ui-pinmap-where-words span { white-space: normal !important; overflow: hidden !important; text-overflow: clip !important; display: -webkit-box !important; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }` }); await page.waitForTimeout(250); await shot(page, "c40-exp");
  facts.c40 = { where: await box(page, ".ui-pinmap-where"), sheet: await box(page, '[role="dialog"]') };
  await page.addStyleTag({ content: `.ui-pinmap-saveas button { height: 44px !important; min-height: 44px !important; }` }); await page.waitForTimeout(250); await shot(page, "c41-exp");
  facts.c41 = { chip: await box(page, ".ui-pinmap-saveas button"), sheet: await box(page, '[role="dialog"]') }; save(); await context.close();
});
test("CR-0042 pin code digits only", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await details(context, page, { geocode: { status: 503, body: { ok: false } } });
  await page.getByLabel("Pin code").fill("12a4"); await page.waitForTimeout(250); await shot(page, "c42-cur");
  await page.getByLabel("Pin code").fill("124"); await page.waitForTimeout(250); await shot(page, "c42-exp"); await context.close();
});
test("CR-0043 the line stays: Ready to save", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await details(context, page);
  await page.getByLabel("House, street, colony, ward").fill("B-12, ground floor"); await page.evaluate(() => (document.activeElement as HTMLElement).blur()); await page.waitForTimeout(400); await shot(page, "c43-cur");
  await page.evaluate(() => { const d = document.querySelector('[role="dialog"]')!; const b = [...d.querySelectorAll("button")].pop()!; const p = document.createElement("p"); p.className = "ui-reason"; p.setAttribute("role", "status"); p.textContent = "Ready to save."; d.insertBefore(p, b); });
  await page.waitForTimeout(400); await shot(page, "c43-exp"); facts.c43 = { sheet: await box(page, '[role="dialog"]') }; save(); await context.close();
});
test("CR-0044 smallest phone: 8 px under Back", async ({ browser }) => {
  const context = await ctx(browser, { w: 320, h: 568 }); const page = await context.newPage(); await details(context, page, { w: 320, h: 568 });
  await shot(page, "c44-cur");
  await page.addStyleTag({ content: `@media (max-height: 600px) { .ui-pinmap-details { gap: 12px !important; padding-top: 16px !important; } }` }); await page.evaluate(() => window.dispatchEvent(new Event("resize"))); await page.waitForTimeout(600); await shot(page, "c44-exp");
  facts.c44 = { sheet: await box(page, '[role="dialog"]'), scroll: await page.evaluate(() => { const d = document.querySelector('[role="dialog"]') as HTMLElement; return [d.clientHeight, d.scrollHeight]; }), cue: await page.getByText("See below").count() }; save(); await context.close();
});

test("CR-0043 v2: no line at all", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await details(context, page);
  await page.addStyleTag({ content: `.ui-pinmap-details .ui-reason { display: none !important; }` }); await page.waitForTimeout(400); await shot(page, "c43b-empty");
  const a = await box(page, '[role="dialog"]');
  await page.getByLabel("House, street, colony, ward").fill("B-12, ground floor"); await page.evaluate(() => (document.activeElement as HTMLElement).blur()); await page.waitForTimeout(400); await shot(page, "c43b-typed");
  facts.c43b = { empty: a, typed: await box(page, '[role="dialog"]') }; save(); await context.close();
});
