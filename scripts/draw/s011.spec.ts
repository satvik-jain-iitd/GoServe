// SCREEN-011 "We don't reach here yet": pictures and measured facts from the LIVE app (main b841882, served on :4180). Round 1, 22 Dec. Not part of the repo.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup, typePlace } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s011"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const note = (k: string, v: unknown) => { const all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {}; all[k] = v; fs.writeFileSync(F, JSON.stringify(all, null, 1)); };
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const ADDR = "Sector 62, Noida, Uttar Pradesh 201301";
type Opt = { w?: number; h?: number; night?: boolean; addr?: string; saved?: boolean; fail?: string };
async function open(context: BrowserContext, page: Page, o: Opt = {}) {
  await page.setViewportSize({ width: o.w ?? 412, height: o.h ?? 915 });
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const net = await setup(context, page, [], { pin: null });
  if (o.saved) net.state.addresses = [{ id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sample Road, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" }];
  if (o.fail) net.state.areaRequest = { ok: false, message: o.fail };
  await page.goto("/customer/"); const t0 = Date.now(); await typePlace(page, "110099", o.addr ?? ADDR);
  await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); const ms = Date.now() - t0;
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900); return { net, ms };
}
const shot = async (page: Page, n: string, wait = 200) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${OUT}/${n}.png` }); };
const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const hex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const items: Record<string, unknown>[] = [];
  for (const e of document.querySelectorAll("main button, main p, main span, main h1, main h2, main b, main img, main svg")) {
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim()).map((n) => n.textContent!.trim()).join(" ");
    if (!own && !["BUTTON", "IMG", "svg"].includes(e.tagName)) continue;
    const bg = bgOf(e.tagName === "BUTTON" ? e : e.parentElement), col = rgb(cs.color)!.c, self = rgb(cs.backgroundColor);
    items.push({ t: (own || e.getAttribute("aria-label") || e.getAttribute("alt") || "").slice(0, 60), tag: e.tagName.toLowerCase(), cls: (e.getAttribute("class") || "").split(/\s+/).slice(0, 3).join("."), box: box(e), size: cs.fontSize, w: cs.fontWeight, lh: cs.lineHeight, color: hex(col), on: hex(self && self.a > 0.99 ? self.c : bg), contrast: ratio(col, self && self.a > 0.99 ? self.c : bg), off: (e as HTMLButtonElement).disabled || undefined, family: cs.fontFamily.split(",")[0] });
  }
  const land = document.querySelector(".ui-landing") as HTMLElement, slip = document.querySelector(".ui-slip") as HTMLElement, btns = [...document.querySelectorAll("main button")]; const last = btns[btns.length - 1].getBoundingClientRect();
  return { items, scroll: [land.scrollHeight, land.clientHeight], slip: box(slip), page: [innerWidth, innerHeight], emptyUnderLast: Math.round(slip.getBoundingClientRect().bottom - last.bottom), focus: document.activeElement?.tagName + "." + (document.activeElement?.textContent || "").slice(0, 30),
    pageBg: getComputedStyle(document.body).backgroundColor, slipBg: getComputedStyle(slip).backgroundColor, title: document.title };
});
const SIZE = { width: 412, height: 915 };

test("open 412", async ({ page, context }) => { const { ms } = await open(context, page); note("open412", { ...(await measure(page)), msToShow: ms }); await shot(page, "open-412");
  note("aria", await page.locator("main").ariaSnapshot()); note("startCover", await page.locator(".ui-start").count()); });
test("saved", async ({ page, context }) => { await open(context, page, { saved: true }); note("saved", await measure(page)); await shot(page, "saved-412");
  await page.getByRole("button", { name: "Deliver to a saved address" }).click(); await page.waitForTimeout(800); note("savedGoes", await page.locator("main h1, main h2").allInnerTexts()); await shot(page, "saved-goes"); });
test("busy", async ({ page, context }) => { const { net } = await open(context, page);
  await context.route("**/rest/v1/rpc/area_request_add_v2*", async () => { await new Promise(() => undefined); });
  const before = await page.screenshot(); const b = page.getByRole("button", { name: "Tell me when you come here" }); await b.click(); await page.waitForTimeout(300); await shot(page, "busy-03", 0);
  await b.click({ force: true }).catch(() => undefined); await page.getByRole("button", { name: "Change location" }).isEnabled().then((e) => note("busyChangeEnabled", e));
  await page.waitForTimeout(2700); await shot(page, "busy-30", 0);
  note("busy", { disabled: await b.isDisabled(), ariaBusy: await b.getAttribute("aria-busy"), words: await b.innerText(), animations: await page.evaluate(() => document.getAnimations().length), opacity: await b.evaluate((e) => getComputedStyle(e).opacity), color: await b.evaluate((e) => getComputedStyle(e).color), border: await b.evaluate((e) => getComputedStyle(e).boxShadow + " | " + getComputedStyle(e).borderColor), calls: net.calls.rpc.filter((c: any) => c.name === "area_request_add_v2").length, sameAsBefore: Buffer.compare(before, await page.screenshot()) === 0 }); });
test("error", async ({ page, context }) => { await open(context, page, { fail: "That pin code is not valid." }); const pos = () => page.evaluate(() => [...document.querySelectorAll("main button")].map((b) => Math.round(b.getBoundingClientRect().top)));
  const p0 = await pos(); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await page.getByRole("alert").waitFor(); const p1 = await pos();
  const m = await measure(page); note("error", { before: p0, after: p1, alert: m.items.filter((i: any) => /not valid/.test(i.t)), focus: m.focus }); await shot(page, "error-412"); });
test("offline", async ({ page, context }) => { await open(context, page); await context.setOffline(true); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await page.waitForTimeout(600); await shot(page, "offline-06", 0); await page.waitForTimeout(5400); await shot(page, "offline-412", 0);
  note("offline", { alert: await page.getByRole("alert").allInnerTexts(), tell: await page.getByRole("button", { name: "Tell me when you come here" }).count(), heads: await page.locator("main h1, main h2, main p").allInnerTexts() }); });
test("long", async ({ page, context }) => { await open(context, page, { addr: "Flat 1203, Tower B, Shri Radha Krishna Residency Phase 2, Near Old Hanuman Mandir, Kankarbagh Main Road, Patna, Bihar 800020" }); const m = await measure(page);
  note("long", { place: m.items.filter((i: any) => /Flat|Tower|Kankarbagh|Patna/.test(i.t)), scroll: m.scroll }); await shot(page, "long-412"); });
test("no address", async ({ page, context }) => { await open(context, page, { addr: "" }); const m = await measure(page); note("noaddr", m.items.filter((i: any) => i.box[1] > 250 && i.box[1] < 420).map((i: any) => i.t)); await shot(page, "noaddr-412"); });
test("night", async ({ page, context }) => { await open(context, page, { night: true }); note("night", await measure(page)); await shot(page, "night-412"); });
for (const [w, h] of [[360, 640], [320, 568]]) test(`small ${w}`, async ({ page, context }) => { await open(context, page, { w, h, saved: true }); const m = await measure(page); note(`s${w}`, { scroll: m.scroll, buttons: m.items.filter((i: any) => i.tag === "button").map((i: any) => [i.t, i.box]), slip: m.slip, emptyUnderLast: m.emptyUnderLast, kicker: m.items.filter((i: any) => /Hot meals/.test(i.t)) }); await shot(page, `${w}x${h}`); });
test("leave", async ({ page, context }) => { await open(context, page); await page.getByRole("button", { name: "Change location" }).click(); await page.waitForTimeout(900); note("changeGoes", { region: await page.getByRole("region", { name: "Pin map" }).count(), heads: await page.locator("main h1, main h2").allInnerTexts() }); await shot(page, "change-goes");
  await page.goBack().catch(() => undefined); await page.waitForTimeout(900); note("backFromMap", await page.locator("main h1, main h2").allInnerTexts()); });
test("back", async ({ page, context }) => { await open(context, page); await page.goBack().catch(() => undefined); await page.waitForTimeout(1000); note("phoneBack", { url: page.url(), heads: await page.locator("main h1, main h2").allInnerTexts().catch(() => []) }); await shot(page, "back-412"); });
test("tell done", async ({ page, context }) => { const { net } = await open(context, page); const t0 = Date.now(); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await page.getByRole("heading", { name: "You found us early. Thank you." }).waitFor(); note("tellDone", { ms: Date.now() - t0, calls: net.calls.rpc.filter((c: any) => c.name === "area_request_add_v2").map((c: any) => c.body) }); });
test("net fails", async ({ page, context }) => { await open(context, page); await context.route("**/rest/v1/rpc/area_request_add_v2*", (r) => r.abort("internetdisconnected"));
  const t0 = Date.now(); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await page.getByRole("alert").waitFor({ timeout: 20000 }); note("netFails", { ms: Date.now() - t0, alert: await page.getByRole("alert").allInnerTexts(), tellEnabled: await page.getByRole("button", { name: "Tell me when you come here" }).isEnabled() }); await shot(page, "netfail-412"); });
test("long icon", async ({ page, context }) => { await open(context, page, { addr: "Flat 1203, Tower B, Shri Radha Krishna Residency Phase 2, Near Old Hanuman Mandir, Kankarbagh Main Road, Patna, Bihar 800020" });
  note("longIcon", await page.evaluate(() => { const s = document.querySelector(".ui-nkplace svg")!.getBoundingClientRect(); const p = document.querySelector(".ui-nkplace")!.getBoundingClientRect(); return { icon: [Math.round(s.width * 10) / 10, Math.round(s.height * 10) / 10], block: Math.round(p.height) }; })); });
