// SCREEN-011, the proposals drawn (22 Dec): each expected picture is the LIVE build (main b841882, :4180) with one proposal applied for the picture; "all" applies every one.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup, typePlace } from "/home/claude/goserve/app/tests/e2e/helpers";
import { reelIn, routeImgs } from "./newlook";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s011"; const F = `${OUT}/facts-p.json`; const note = (k: string, v: unknown) => { const all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {}; all[k] = v; fs.writeFileSync(F, JSON.stringify(all, null, 1)); };
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const LONG = "Flat 1203, Tower B, Shri Radha Krishna Residency Phase 2, Near Old Hanuman Mandir, Kankarbagh Main Road, Patna, Bihar 800020";
type Opt = { w?: number; h?: number; addr?: string; saved?: boolean; fail?: string };
async function open(context: BrowserContext, page: Page, o: Opt = {}) {
  await page.setViewportSize({ width: o.w ?? 412, height: o.h ?? 915 }); await routeImgs(context);
  const net = await setup(context, page, [], { pin: null });
  if (o.saved) net.state.addresses = [{ id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sample Road, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" }];
  if (o.fail) net.state.areaRequest = { ok: false, message: o.fail };
  await page.goto("/customer/"); await typePlace(page, "110099", o.addr ?? "Sector 62, Noida, Uttar Pradesh 201301");
  await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700); return net;
}
type Set = { reel?: boolean; nokicker?: boolean; line?: boolean; icon?: boolean; swap?: boolean };
async function apply(page: Page, s: Set) {
  await page.evaluate((s) => {
    const tell = [...document.querySelectorAll<HTMLElement>("main button")].find((b) => /Tell me/.test(b.textContent || ""))!, change = [...document.querySelectorAll<HTMLElement>("main button")].find((b) => /Change location/.test(b.textContent || ""))!;
    if (s.nokicker) document.querySelector(".ui-landing-head .ui-kicker")?.remove();
    if (s.icon) (document.querySelector(".ui-nkplace svg") as SVGElement).style.flex = "none";
    if (s.line && !document.getElementById("rv-line")) { const p = document.createElement("p"); p.id = "rv-line"; p.className = "ui-note"; p.style.cssText = "text-align: center; font-size: 14px; margin: -4px 0 0"; p.textContent = "We message you the day we open here."; tell.after(p); }
    if (s.swap) { tell.className = "ui-btn big"; change.className = "ui-btn ghost big"; const last = [...change.parentElement!.querySelectorAll(":scope > button")].pop()!; const line = document.getElementById("rv-line"); last.after(tell); if (line) tell.after(line); change.parentElement!.insertBefore(change, tell); }
    const t = document.querySelector(".ui-slip-title") as HTMLElement; if (s.nokicker) t.style.setProperty("text-wrap", "balance");
  }, s);
  if (s.reel) await reelIn(page, ".ui-nkplace", 1.0);
}
const shot = async (page: Page, n: string, wait = 250) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}/${n}.png` }); };
const fit = (page: Page) => page.evaluate(() => { const l = document.querySelector(".ui-landing") as HTMLElement; const h = document.querySelector(".rv-host") as HTMLElement | null; return { scroll: [l.scrollHeight, l.clientHeight], reel: h ? Math.round(h.clientHeight) : null, buttons: [...document.querySelectorAll("main button")].map((b) => [(b.textContent || "").trim(), Math.round(b.getBoundingClientRect().top), Math.round(b.getBoundingClientRect().height)]) }; });

test("reel", async ({ page, context }) => { await open(context, page); await apply(page, { reel: true }); note("reel", await fit(page)); await shot(page, "e-reel"); });
test("nokicker", async ({ page, context }) => { await open(context, page); await apply(page, { nokicker: true }); note("nokicker", await fit(page)); await shot(page, "e-nokicker"); });
test("nokicker 320", async ({ page, context }) => { await open(context, page, { w: 320, h: 568, saved: true }); await apply(page, { nokicker: true }); note("nokicker320", await fit(page)); await shot(page, "e-320"); });
test("line", async ({ page, context }) => { await open(context, page); await apply(page, { line: true }); note("line", await fit(page)); await shot(page, "e-line"); });
test("icon", async ({ page, context }) => { await open(context, page, { addr: LONG }); await apply(page, { icon: true }); note("icon", await page.evaluate(() => { const r = document.querySelector(".ui-nkplace svg")!.getBoundingClientRect(); return [r.width, r.height]; })); await shot(page, "e-icon"); });
test("swap", async ({ page, context }) => { await open(context, page); await apply(page, { swap: true }); await shot(page, "e-swap"); });
test("busy", async ({ page, context }) => { await open(context, page);
  await page.evaluate(() => { const b = [...document.querySelectorAll<HTMLButtonElement>("main button")]; const tell = b.find((x) => /Tell me/.test(x.textContent || ""))!; tell.classList.add("is-busy"); tell.setAttribute("aria-busy", "true"); const s = document.createElement("span"); s.className = "ui-busy-bar"; tell.appendChild(s);
    for (const o of b) if (o !== tell) { o.style.opacity = "0.5"; o.style.pointerEvents = "none"; } });
  await page.waitForTimeout(60); await page.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 500; })); await shot(page, "e-busy", 80); });
test("error", async ({ page, context }) => { await open(context, page, { fail: "x" }); const pos = () => page.evaluate(() => [...document.querySelectorAll("main button")].map((b) => Math.round(b.getBoundingClientRect().top)));
  // room for the line is kept above the buttons, so nothing moves when it shows
  await page.evaluate(() => { const p = document.createElement("p"); p.id = "rv-room"; p.className = "ui-field-error"; p.style.cssText = "min-height: 20px; visibility: hidden"; p.textContent = "."; document.querySelector(".ui-nkplace")!.after(p); });
  const p0 = await pos(); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await page.getByRole("alert").waitFor();
  await page.evaluate(() => { const a = document.querySelector('main [role="alert"]') as HTMLElement; a.textContent = "No internet. Connect and tap again."; const room = document.getElementById("rv-room")!; room.replaceWith(a); });
  note("error", { before: p0, after: await pos() }); await shot(page, "e-error"); });
test("all", async ({ page, context }) => { await open(context, page); await apply(page, { nokicker: true, line: true, icon: true, reel: true }); note("all", await fit(page)); await shot(page, "e-all"); });
test("all 360", async ({ page, context }) => { await open(context, page, { w: 360, h: 640, saved: true }); await apply(page, { nokicker: true, line: true, icon: true, reel: true }); note("all360", await fit(page)); await shot(page, "e-all-360"); });
