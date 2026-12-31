// 23 Dec: thread 6b3f070a. SCREEN-011 redrawn in the menu's shape (CR-0078). The live build's screen with its content replaced for the picture.
import { nb, busy, work } from "./nightb";
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup, typePlace } from "/home/claude/goserve/app/tests/e2e/helpers";
import { routeImgs, REEL_CSS } from "./newlook";
const OUT = "/home/claude/work/review/zz"; const LONG = "Flat 1203, Tower B, Shri Radha Krishna Residency Phase 2, Near Old Hanuman Mandir, Kankarbagh Main Road, Patna, Bihar 800020";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
type O = { w?: number; h?: number; night?: boolean; saved?: boolean; look?: "bar" | "one"; err?: string; busy?: boolean; addr?: string; t?: number };
async function draw(page: Page, context: BrowserContext, name: string, o: O = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await page.setViewportSize({ width: o.w ?? 412, height: o.h ?? 915 }); await routeImgs(context); await setup(context, page, [], { pin: null });
  await page.goto("/customer/"); await typePlace(page, "110099", o.addr ?? "Sector 62, Noida, Uttar Pradesh 201301"); await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 }); await page.waitForTimeout(900); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(([o, reel]) => { const x = o as O; const root = document.querySelector(".ui-landing") as HTMLElement; const place = document.querySelector(".ui-nkplace b")!.textContent!, rest = document.querySelector(".ui-nkplace span span")?.textContent ?? "";
    const i = (d: string, s = 22, w = 2) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" style="flex:none" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const PIN = '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>', BELL = '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.500l1.600 1.800H4.400z"/><path d="M10 21a2.200 2.200 0 0 0 4 0"/><path d="M12 3v2"/>', BOOK = '<path d="M7 4h10v16.500l-5-4-5 4z"/>', DOWN = '<path d="M6 9l6 6 6-6"/>';
    const st = document.createElement("style"); st.textContent = reel + `
 .nx { position: fixed; inset: 0; display: flex; flex-direction: column; background: var(--nx-page); z-index: 5; --nx-page: #fff; --nx-top: #45654E; --nx-main: #45654E; --nx-ink: #fff; --nx-line: #45654E; --nx-side: #45654E }
 [data-theme="night"] .nx { --nx-page: #0b1220; --nx-top: #1C2740; --nx-main: #FFDE59; --nx-ink: #263528; --nx-line: #FFDE59; --nx-side: #FFDE59 }
 .nx-panel { position: absolute; left: 0; right: 0; top: 0; background: var(--nx-top); border-radius: 0 0 20px 20px }
 .nx-place { position: relative; display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 38px 20px 14px; border: 0; background: none; color: #fff; font: inherit; text-align: left }
 .nx-place .t { min-width: 0; display: flex; flex-direction: column; gap: 1px } .nx-place b { font-family: var(--gs-font-display); font-size: 21px; line-height: 26px; font-weight: 700; display: flex; align-items: center; gap: 6px } .nx-place b svg { color: #FFDE59 } .nx-place small { font-size: 14px; line-height: 19px; color: rgba(255,255,255,.86); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden }
 .nx-host { position: relative; flex: 1; min-height: 0; margin: 0 20px } .nx-host .rv-stage { border-radius: 10px; box-shadow: 0 10px 28px rgba(20,28,20,.22) } .nx-host .rv-bars { top: auto; bottom: 12px } .nx-host .rv-bars i b { background: #FFDE59 }
 .nx-cap { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; margin: 0; padding: 90px 20px 30px; color: #fff; font-family: var(--gs-font-display); font-weight: 700; font-size: 30px; line-height: 1.12; letter-spacing: -.01em; text-wrap: balance; background: linear-gradient(to top, rgba(16,13,8,.88), rgba(16,13,8,.62) 46%, rgba(16,13,8,0)) }
 .nx-bar { position: relative; padding: 0 20px 20px } .nx-err { margin: 0; height: 36px; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600; color: var(--gs-error-text, var(--gs-text)) }
 .nx-join { display: flex; height: 56px; box-sizing: border-box; border: 1px solid var(--nx-line); border-radius: 6px; overflow: hidden } .nx-join button { position: relative; flex: 1 1 0; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 9px; border: 0; background: transparent; color: var(--nx-side); font: inherit; font-size: 16px; font-weight: 700; white-space: nowrap } .nx-join button + button { border-left: 1px solid var(--nx-line) } .nx-join button.m { background: var(--nx-main); color: var(--nx-ink) }
 .nx-join.b button:not(.m) { opacity: .5 } .nx-join.b .m::after { content: ""; position: absolute; left: 0; bottom: 0; height: 4px; width: 46%; background: #FFDE59 } [data-theme="night"] .nx-join.b .m::after { background: #263528 }`; document.head.append(st);
    const seg = (d: string, t: string, m = "") => `<button type="button" class="${m}">${i(d)}<span>${t}</span></button>`;
    const bar = x.look === "one" ? `<div class="nx-join">${seg(BELL, "Tell me when you come", "m")}</div>` : `<div class="nx-join${x.busy ? " b" : ""}">${x.saved ? seg(BOOK, "Saved") + seg(BELL, "Tell me", "m") + seg(PIN, "Change") : seg(PIN, "Change") + seg(BELL, "Tell me", "m")}</div>`;
    const d = document.createElement("div"); d.className = "nx"; d.innerHTML = `<div class="nx-panel"></div><div class="nx-place"><span class="t"><b>${i(PIN)}${place}${x.look === "one" ? i(DOWN, 20, 2.4) : ""}</b>${rest ? `<small>${rest}</small>` : ""}</span></div><div class="nx-host"><div class="rv-stage"><img src="/rv/reel-tadka-p-720.webp" alt="" style="opacity:1;transform:scale(1.03)"><div class="rv-bars">${"<i><b></b></i>".repeat(4)}</div><h2 class="nx-cap">We don't reach here yet</h2></div></div><div class="nx-bar"><p class="nx-err">${x.err ?? ""}</p>${bar}</div>`;
    root.append(d); [...d.querySelectorAll<HTMLElement>(".rv-bars b")].forEach((b, k) => (b.style.transform = `scaleX(${k ? 0 : 0.35})`));
    const h = d.querySelector(".nx-host")!.getBoundingClientRect(); (d.querySelector(".nx-panel") as HTMLElement).style.height = `${h.top + Math.min(h.height * 0.36, 210)}px`; }, [o, REEL_CSS] as const);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".nx img")].every((i) => i.complete && i.naturalWidth > 0)); await page.waitForTimeout(300);
  console.log("KM", name, await page.evaluate(() => JSON.stringify([...document.querySelectorAll(".nx-place,.nx-host,.nx-cap,.nx-join,.nx-join button")].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), Math.round(r.width), e.scrollWidth > e.clientWidth + 1]; }))));
  await nb(page); await page.screenshot({ path: `${OUT}/sl-${name}.png` }); await work(page, OUT, `sl-${name}`); }
test("a", async ({ page, context }) => draw(page, context, "a"));
test("night", async ({ page, context }) => draw(page, context, "night", { night: true }));
test("360", async ({ page, context }) => draw(page, context, "360", { w: 360, h: 640 }));
test("err", async ({ page, context }) => draw(page, context, "err", { err: "No internet. Connect and tap again." }));
test("busy", async ({ page, context }) => draw(page, context, "busy", { busy: true }));
test("long", async ({ page, context }) => draw(page, context, "long", { addr: LONG }));
test("320", async ({ page, context }) => draw(page, context, "320", { w: 320, h: 568 }));

test("360n", async ({ page, context }) => draw(page, context, "360n", { w: 360, h: 640, night: true }));
