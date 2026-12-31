// 23 Dec, draft 3 of CR-0053 after his comment (the cream page and the search field read as dirty; the counter is too big). Built on m22.spec.ts.
// 22 Dec, second run: the menu final (CR-0053: the B2 layout he preferred, with the round + and the pill) and the colour directions (CR-0054),
// drawn on the live build (main b841882, :4180). His 12 menu pictures; prices and the one-line words are samples for the picture.
// Layout and colours are CSS injected for the picture; taps are real. D0 = today's colours, D1 = warm paper + yellow accents, D2 = D1 + yellow main buttons.
import { test, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup, order } from "/home/claude/goserve/app/tests/e2e/helpers";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { NINE, STEPS } from "/home/claude/goserve/app/tests/e2e/screensSteps";
import { ic, CSS, WHITE } from "./payparts";
import { newWelcome, routeImgs } from "./newlook";
import { expect } from "@playwright/test";
import { night, one, I, tiles } from "./storylib";
const Z = "/home/claude/work/review/zp";
const OUT = "/home/claude/work/review/pay2"; const IMG = "/home/claude/work/review/m013/img/";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const F = `${OUT}/facts.json`; const note = (k: string, v: unknown) => { const all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {}; all[k] = v; fs.writeFileSync(F, JSON.stringify(all, null, 1)); };
const NAMES = ["Veg thali", "Rajma chawal", "Chhole chawal", "Kadhi chawal", "Khichdi", "Aloo paratha", "Methi paratha", "Besan cheela", "Uttapam", "Litti chokha", "Poha", "Luchi aloo"];
const WORDS = ["Dal, sabzi, rice, 3 rotis, salad", "Slow-cooked rajma, steamed rice, onion and lemon", "Spiced chhole, steamed rice, green chutney", "Besan kadhi, rice, aloo bhujiya", "Dal khichdi with papad and ghee", "Two parathas, curd, pickle",
  "Two parathas with tamatar chutney", "Two cheelas with hari chutney", "With sambar and nariyal chutney", "Roasted litti, chokha, ghee", "Poha and jalebi, with chai", "Luchi, aloo dum, a rasgulla"];
const PRICE = [125, 110, 110, 100, 90, 80, 80, 70, 90, 90, 60, 80];
const MENU = NAMES.map((name, i) => ({ id: `d${i}`, name, price_paise: PRICE[i] * 100, image_url: `https://img.test/${String(i).padStart(2, "0")}.webp`, image_credit: null, veg: true, category: i === 0 ? "Thali" : i < 5 ? "Mains" : i < 9 ? "Breakfast" : "Bihar specials", available: true, description: WORDS[i], kitchen_id: "k1" }));
const LAYOUT = `
 .ui-tile { grid-template-columns: minmax(0,1fr) 132px !important; grid-template-areas: "body photo" !important; align-items: start !important; gap: 14px !important; padding: 16px 0 26px !important; position: relative }
 .ui-tile > .ui-photo-btn { grid-area: photo }
 .ui-tile .ui-photo, .ui-tile .ui-ph { width: 132px !important; height: 132px !important; border-radius: 14px !important; border: 0 !important }
 .ui-tile > .ui-tile-body { grid-area: body; gap: 6px !important; padding-top: 4px }
 .ui-tile h3 { font-size: 18px !important; line-height: 1.25 !important }
 .ui-tile .ui-meta { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin: 0; font-size: 14px; line-height: 1.35; color: var(--gs-text-muted) }
 .ui-tile .ui-price { margin-top: 4px; font-weight: 600; font-size: 17px }
 .rv-tag { display: inline-block; padding: 2px 9px; border-radius: 999px; background: var(--rv-tag-bg, #E9EFE3); color: #263528; font-size: 12px; font-weight: 700; width: fit-content }
 .ui-tile > .rv-add { grid-area: photo; align-self: end; justify-self: end; transform: translate(8px, 12px) }
 .rv-add { width: 46px !important; min-width: 46px !important; height: 46px !important; min-height: 46px !important; padding: 0 !important; border-radius: 23px !important;
   background-color: var(--rv-add-bg, var(--md-primary)) !important; border: var(--rv-add-border, 0) !important; box-shadow: 0 2px 8px rgba(30,40,20,.28), 0 0 0 3px var(--rv-ring, #fff) !important; color: transparent !important; font-size: 0 !important;
   background-image: var(--rv-plus) !important; background-size: 24px !important; background-repeat: no-repeat !important; background-position: center !important }
 .ui-tile > .rv-step { grid-area: photo; align-self: end; justify-self: center; transform: translateY(12px) }
 .rv-step { height: 44px !important; min-height: 44px !important; border-radius: 22px !important; background: var(--rv-add-bg, var(--md-primary)) !important; color: var(--rv-add-ink, #fff) !important;
   border: var(--rv-add-border, 0) !important; box-shadow: 0 2px 8px rgba(30,40,20,.28), 0 0 0 3px var(--rv-ring, #fff) !important; padding: 0 4px !important; gap: 2px !important; width: 116px; display: flex !important; justify-content: space-between; align-items: center }
 .rv-step button { width: 40px !important; min-width: 40px !important; height: 40px !important; min-height: 40px !important; color: inherit !important; background: transparent !important; border: 0 !important; font-size: 20px !important }
 .rv-step output, .rv-step span { min-width: 18px; text-align: center; font-weight: 800; font-size: 17px; color: inherit !important }
 :root { --rv-plus: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 5v14M5 12h14' stroke='white' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E") }`;
const INKPLUS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 5v14M5 12h14' stroke='%23263528' stroke-width='2.8' stroke-linecap='round'/%3E%3C/svg%3E")`;
// D1: the page turns from green-grey to warm paper, lines from sage to sand, and yellow marks what you can eat or add. Day only; Night keeps its tokens and takes the yellow.
const WARM = `
 html:not([data-theme="night"]) { --gs-cream: #F6F0E4 !important; --gs-sage: #E4DAC6 !important; --gs-zigzag: #F2C94C !important; --md-background: #F6F0E4 !important; --md-outline-variant: #E4DAC6 !important; --md-surface-variant: #EFE7D6 !important; --rv-tag-bg: #FFDE59 }
 :root { --rv-add-bg: #FFDE59; --rv-add-ink: #263528; --rv-add-border: 1.5px solid #263528; --rv-plus: ${INKPLUS}; --rv-tag-bg: #FFDE59 }
 html[data-theme="night"] { --rv-ring: #1c2740 }`;

// D3 (23 Dec): a white page, clean cool lines, a white search field; yellow stays only on what you add. The + is 38 px and the counter 98 x 38 px, at the corner where the + was.
const FRESH = `
 html:not([data-theme="night"]) { --gs-cream: #FFFFFF !important; --md-background: #FFFFFF !important; --gs-sage: #E8ECE5 !important; --md-outline-variant: #E8ECE5 !important; --md-surface-variant: #FFFFFF !important; --gs-zigzag: #FFDE59 !important; --rv-tag-bg: #FFDE59 }
 :root { --rv-add-bg: #FFDE59; --rv-add-ink: #263528; --rv-add-border: 1.5px solid #263528; --rv-plus: ${INKPLUS}; --rv-tag-bg: #FFDE59 }
 .rv-add { width: 38px !important; min-width: 38px !important; height: 38px !important; min-height: 38px !important; border-radius: 19px !important; background-size: 20px !important; box-shadow: 0 1px 5px rgba(30,40,20,.25), 0 0 0 2px var(--rv-ring, #fff) !important }
 .ui-tile > .rv-step { justify-self: end !important; transform: translate(8px, 12px) !important }
 html:not([data-theme="night"]) .ui-search-box { background: #FFFFFF !important }
 .rv-step { box-sizing: border-box !important; height: 38px !important; min-height: 38px !important; width: 96px !important; border-radius: 19px !important; padding: 0 2px !important; box-shadow: 0 1px 5px rgba(30,40,20,.25), 0 0 0 2px var(--rv-ring, #fff) !important }
 .rv-step button { width: 30px !important; min-width: 30px !important; height: 32px !important; min-height: 32px !important; font-size: 18px !important }
 .rv-step output, .rv-step span { font-size: 15px !important }
 html[data-theme="night"] { --rv-ring: #1c2740 }`;
const lay = async (page: Page, d: 0 | 1 | 2 | 3) => {
  await page.addStyleTag({ content: LAYOUT + (d === 3 ? FRESH : d ? WARM : "") });
  await page.evaluate(() => { const mark = () => { for (const b of document.querySelectorAll<HTMLElement>(".ui-tile > button, .ui-hero .body button")) if (/^Add /.test(b.getAttribute("aria-label") || "")) b.classList.add("rv-add");
      for (const b of document.querySelectorAll<HTMLElement>(".ui-tile button, .ui-hero .body button")) if (/^Less /.test(b.getAttribute("aria-label") || "") && !b.parentElement!.matches(".ui-tile, .body")) b.parentElement!.classList.add("rv-step");
      for (const t of document.querySelectorAll(".ui-tile")) if ((t.querySelector("h3")?.textContent || "").trim() === "Rajma chawal" && !t.querySelector(".rv-tag")) { const s = document.createElement("span"); s.className = "rv-tag"; s.textContent = "Most ordered"; t.querySelector(".ui-tile-body")!.prepend(s); } };
    mark(); new MutationObserver(mark).observe(document.body, { subtree: true, childList: true }); });
  if (d === 2) await yellowLead(page);
};
// D2 only: every fill in the action green becomes yellow with ink words (buttons, the bill bar, the round account button)
const yellowLead = (page: Page) => page.evaluate(() => { const go = () => { for (const e of document.querySelectorAll<HTMLElement>("button, a, .ui-btn, [class*=bar], [class*=cart]")) { const c = getComputedStyle(e).backgroundColor; if (c === "rgb(69, 101, 78)") { e.style.setProperty("background-color", "#FFDE59", "important"); e.style.setProperty("color", "#263528", "important"); e.style.setProperty("box-shadow", "inset 0 0 0 1.5px #263528", "important"); for (const k of e.querySelectorAll<HTMLElement>("*")) k.style.setProperty("color", "#263528", "important"); } } };
  go(); new MutationObserver(go).observe(document.body, { subtree: true, childList: true }); });
async function openMenu(page: Page, c: BrowserContext, w: number, h: number, night = false) {
  if (night) await c.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await page.clock.install({ time: NINE }); await page.setViewportSize({ width: w, height: h }); await routeImgs(c);
  await c.route("https://img.test/**", (r) => r.fulfill({ path: IMG + r.request().url().split("/").pop(), contentType: "image/webp" }));
  const net = await setup(c, page); net.state.menu = MENU.map((d) => ({ ...d }));
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Rajma chawal" }).waitFor();
  await page.waitForFunction(() => [...document.images].filter((i) => i.src.includes("img.test")).every((i) => i.complete)); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
}
const scrollTo = async (page: Page, y: number) => { await page.locator(".ui-scroll").evaluate((el, y) => el.scrollTo(0, y), y); await page.waitForTimeout(300); };
// the moving banner on top of the menu (his note on Toing and Blinkit): the Today photo becomes a slow reel; photos now, a silent 6 to 8 s film later
const banner = async (page: Page, t: number) => { await page.evaluate((t) => { const ph = document.querySelector(".ui-hero .page .photo") as HTMLElement; if (!ph.querySelector(".rv-ban")) { const d = document.createElement("div"); d.className = "rv-ban"; d.style.cssText = "position:absolute;inset:0;z-index:1";
      d.innerHTML = ["reel-tadka-p-720", "reel-dal-p-720"].map((s) => `<img src="/rv/${s}.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 55%">`).join("") + `<div style="position:absolute;left:12px;right:12px;bottom:10px;display:flex;gap:6px">${'<i style="flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.4);position:relative;overflow:hidden"><b style="position:absolute;inset:0;background:#fff;transform-origin:left"></b></i>'.repeat(3)}</div>`;
      ph.appendChild(d); const tag = ph.querySelector(".ui-tag") as HTMLElement | null; if (tag) tag.style.zIndex = "2"; }
    const S = 3.2, Fd = 0.7, imgs = [...document.querySelectorAll<HTMLElement>(".rv-ban img")], n = 3, i = Math.floor(t / S) % n, p = (t % S) / S, into = (t % S) - (S - Fd);
    // slides: 0 tadka, 1 dal pour, 2 the plated thali (the app's own Today photo, under the banner)
    imgs.forEach((im, k) => { const next = k === (i + 1) % n && into > 0; im.style.opacity = String(k === i ? (i === 1 && into > 0 ? 1 - into / Fd : 1) : next ? into / Fd : 0); im.style.transform = `scale(${1 + 0.08 * (k === i ? p : 0)})`; });
    [...document.querySelectorAll<HTMLElement>(".rv-ban b")].forEach((b, k) => (b.style.transform = `scaleX(${k < i ? 1 : k === i ? p : 0})`)); }, t);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".rv-ban img")].every((i) => i.complete)); };
const share = (page: Page) => page.evaluate(() => { const t = document.querySelector(".ui-tile")!; const ph = t.querySelector("img, .ui-photo, .ui-ph")!.getBoundingClientRect(); const tabs = document.querySelector(".ui-tabs")?.getBoundingClientRect().top ?? innerHeight; const sc = document.querySelector(".ui-scroll")!.getBoundingClientRect().top;
  return { photo: [Math.round(ph.width), Math.round(ph.height)], tile: Math.round(t.getBoundingClientRect().height), rowsPerScreen: Math.round(((tabs - sc) / t.getBoundingClientRect().height) * 10) / 10 }; });



// 23 Dec, CR-0072: no count or amount inside a button. The menu's View bill and the order page's Pay now carry their line above the button. DOM changed for the picture only.
const barUp = (page: Page) => page.evaluate(() => { for (const b of document.querySelectorAll<HTMLElement>(".ui-btn.bar")) { const n = b.querySelector<HTMLElement>(".mono"); if (!n) continue; const p = document.createElement("p"); p.className = "mono rv-sum"; p.textContent = n.textContent;
  p.style.cssText = "margin:0;text-align:center;font-size:14px;line-height:20px;color:var(--md-on-background)"; n.remove(); b.before(p); b.style.setProperty("justify-content", "center", "important"); b.style.width = "100%";
  const f = b.closest<HTMLElement>(".ui-sticky"); if (f) { f.style.flexDirection = "column"; f.style.gap = "6px"; f.style.alignItems = "center"; b.style.flex = "none"; b.style.height = "56px"; } } });
const snap = async (page: Page, n: string) => { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${n}.png` }); };
const add = async (page: Page, two: boolean) => { await page.getByRole("button", { name: "Add Rajma chawal" }).click(); if (two) await page.getByRole("button", { name: "More Rajma chawal" }).click(); await page.waitForTimeout(400); };

// 23 Dec, CR-0073: the top of the menu in colour. A green, B yellow, C the banner photo runs up behind it. CSS for the picture only.
const TILE = `.ui-where-label svg:last-of-type { stroke-width: 2.5 } .ui-top { border-bottom: 0 !important; padding-top: 36px !important } .ui-search-box { background: #fff !important; border-color: transparent !important; color: #46524A !important } .ui-search-filter { color: #45654E !important }`;
const GREEN = TILE + ` .ui-top { background: #45654E !important; color: #fff } .ui-where-line, .ui-veg-top .mono { color: rgba(255,255,255,.88) !important } .ui-where-label svg:first-child { color: #FFDE59 !important } .ui-circle { background: #FFDE59 !important; color: #263528 !important } .ui-switch.small:not(:checked) { background: rgba(255,255,255,.28) !important; border-color: rgba(255,255,255,.7) !important } .ui-where-label svg:last-of-type { color: #fff !important } .ui-switch.small:checked { background: #fff !important; border-color: #fff !important } .ui-switch.small:checked::before { background: #45654E !important }`;
const NIGHTG = TILE.replace("background: #fff !important; border-color: transparent !important; color: #46524A !important", "") .replace(".ui-search-filter { color: #45654E !important }", "") + ` .ui-top { background: #22382B !important } .ui-where-label svg:first-child { color: #FFDE59 !important } .ui-circle { background: #FFDE59 !important; color: #263528 !important }`;
const YELLOW = TILE + ` .ui-top { background: #FFDE59 !important; color: #263528 } .ui-where-line, .ui-veg-top .mono { color: #263528 !important } .ui-search-box { border-color: #263528 !important } .ui-where-label svg:first-child { color: #263528 !important } .ui-switch.small:not(:checked) { background: #fff !important; border-color: #263528 !important } .ui-switch.small:not(:checked)::before { background: #263528 !important }`;
const flow = (c: string) => ` .ui-greet { display: none !important } .ui-hero { margin-top: 0 !important; padding-top: 4px } .ui-hero::before { content: ""; position: absolute; left: -20px; right: -20px; top: -2px; height: 116px; background: ${c}; border-radius: 0 0 20px 20px } .ui-hero > * { position: relative } .ui-hero .photo { border: 0 !important; border-radius: 10px !important }`;
const PHOTO = GREEN + ` .ui-top { position: absolute !important; left: 0; right: 0; top: 0; z-index: 5; background: linear-gradient(to bottom, rgba(18,20,14,.82), rgba(18,20,14,.62) 60%, rgba(18,20,14,0)) !important; padding-bottom: 34px !important } .ui-greet { display: none !important } .ui-hero { margin: 0 !important } .ui-hero .photo { aspect-ratio: auto !important; height: 400px; border: 0 !important; border-radius: 0 0 20px 20px !important } .ui-hero .photo .ui-tag { top: auto !important; bottom: 26px } .ui-hero .body { padding: 12px 20px 0 !important }`;
const put = async (page: Page, css: string) => { await page.addStyleTag({ content: css }); };
const BRIGHT = (c: string) => TILE.replace("background: #fff !important; border-color: transparent !important; color: #46524A !important", "background: #0B1220 !important; border-color: #0B1220 !important").replace(".ui-search-filter { color: #45654E !important }", "") + ` .ui-top { background: ${c} !important; color: #263528 !important } .ui-where-line, .ui-veg-top .mono { color: #263528 !important } .ui-where-label svg { color: #263528 !important } .ui-circle { background: #0B1220 !important; color: ${c} !important } .ui-switch.small:not(:checked) { background: transparent !important; border: 1.5px solid #263528 !important } .ui-switch.small:not(:checked)::before { background: #263528 !important }`;
const CALM = TILE.replace("background: #fff !important; border-color: transparent !important; color: #46524A !important", "background: #0B1220 !important; border-color: #FFDE59 !important").replace(".ui-search-filter { color: #45654E !important }", ".ui-search-filter { color: #FFDE59 !important }") + ` .ui-top { background: #1C2740 !important } .ui-where-label svg { color: #FFDE59 !important } .ui-circle { background: #FFDE59 !important; color: #263528 !important }`;


// 23 Dec, CR-0076 (thread a834fcc9): how you pay. One line in the bill's bar, one sheet with every way. The live bill in the white look; the note is folded (CR-0055). Letters stand in for the UPI apps' own marks.
type R = [string, string, string, string];   // icon, name, small words, "on" | "" | ">"
const G: Record<string, [string, R[]][]> = {
  full: [["Last used", [["P", "PhonePe", "UPI", "on"]]], ["Pay now with UPI", [["G", "Google Pay", "", ""], ["T", "Paytm", "", ""], ["upi", "Any other UPI app", "", ""]]], ["Pay now, other ways", [["card", "Credit or debit card", "", ">"], ["wallet", "Wallets", "Paytm, Amazon Pay, MobiKwik", ">"], ["bank", "Netbanking", "", ">"]]], ["Pay at the door", [["cash", "Cash", "", ""], ["qr", "UPI", "Scan the rider's QR", ""]]]],
  door: [["Pay at the door", [["cash", "Cash", "", "on"], ["qr", "UPI", "Scan the rider's QR", ""]]]] };
const bill = async (page: Page, context: BrowserContext, night: boolean, w: number, h: number, m: R, sheet: string) => {
  await openMenu(page, context, w, h, night); await lay(page, night ? 0 : 3); await add(page, true); await page.getByRole("button", { name: /View bill/ }).click(); await page.waitForTimeout(900);
  await page.getByPlaceholder("10 digit number").fill("9876543210").catch(() => undefined); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.addStyleTag({ content: CSS + (night ? "" : WHITE + ".ui-field input,.ui-field textarea,.ui-eg{background:#fff!important}") });
  await page.evaluate(([m, icon]) => { const f = document.getElementById("note")!.closest(".ui-field") as HTMLElement; const b = document.createElement("button"); b.type = "button"; b.className = "ui-link"; b.style.cssText = "display:flex;align-items:center;gap:8px;min-height:48px;padding:0;font-weight:600;text-align:left"; b.innerHTML = '<span aria-hidden="true" style="font-size:20px;line-height:1">+</span> Add a note for the kitchen'; f.before(b); f.style.display = "none";
    document.querySelector<HTMLElement>("fieldset.ui-pay")!.style.display = "none";
    const row = document.querySelector<HTMLElement>(".bill-foot-row")!; const u = document.createElement("button"); u.type = "button"; u.className = "rv-use"; u.innerHTML = `${icon}<span class="t"><small>Pay using</small><b>${m} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg></b></span><span class="a">₹220</span>`; row.replaceWith(u);
  }, [m[1], ic(m[0])] as const);
  if (sheet) await page.evaluate((html) => { const d = document.createElement("div"); d.className = "ui-sheet-back"; d.innerHTML = html; (document.querySelector("#root > *") ?? document.body).append(d); }, `<div class="ui-sheet rv-pay"><div class="ui-sheet-head"><h2>Pay using</h2><span class="mono">₹220</span></div>${G[sheet].map(([t, rs]) => `<h3>${t}</h3><div class="g">${rs.map(([i, n, s, o]) => `<button type="button" class="rv-row">${ic(i)}<span class="t">${n}${s ? `<small>${s}</small>` : ""}</span>${o === ">" ? '<svg class="rv-ch" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>' : `<span class="rv-rd ${o}"></span>`}</button>`).join("")}</div>`).join("")}</div>`);
  const o = await page.evaluate(() => { const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), Math.round(b.top)]; }; const sh = document.querySelector(".ui-sheet") as HTMLElement | null; return { use: r(".rv-use"), btn: document.querySelector(".bill-foot .ui-btn")!.textContent, row: r(".rv-row"), sheet: r(".ui-sheet"), scrolls: sh ? sh.scrollHeight - sh.clientHeight : null }; }); console.log("P2", JSON.stringify(o));
};

const DAY2 = GREEN + flow("#45654E"), NGT2 = CALM + flow("#1C2740");
const YN2 = `html:not([data-theme="night"]) { --gs-off-white: #ffffff !important; --gs-sage: #E1E6DD !important; --md-outline-variant: #E1E6DD !important; --md-surface: #fff !important } html:not([data-theme="night"]) .ui-tabs { background: #fff !important } html[data-theme="night"] { --gs-action: #FFDE59 !important; --gs-on-action: #263528 !important; --md-outline: #7C89A6 !important; --md-primary: #FFDE59 !important; --md-on-primary: #263528 !important } .ui-hero .photo { border-radius: 10px !important } .ui-btn.bar { box-shadow: none !important }
 .rv-ban b { background: #FFDE59 !important } .ui-top { border-radius: 0 !important }`;
// the panel as one piece: the scrolled top keeps the panel's round lower corners, so the edge "parks" there (his window shield, 23 Dec)
const PARK = (c: string) => ` .ui-top { border-radius: 0 0 20px 20px !important; position: relative; z-index: 3; box-shadow: 0 6px 14px rgba(38,53,40,.14) !important } .ui-top::before { content: none !important } .ui-top + *, .ui-scroll { margin-top: -20px !important; padding-top: 20px !important; background: transparent }`;
const cap = async (page: Page, n: string) => { await page.waitForTimeout(280); await page.screenshot({ path: `${Z}/${n}.png` }); };
const menu = async (page: Page, context: BrowserContext, nt: boolean, w = 412, h = 915) => { await openMenu(page, context, w, h, nt); await lay(page, 3); await put(page, (nt ? NGT2 : DAY2) + YN2); await banner(page, 1.4); };

// ---- every remaining customer state, reached as in capture/customer.cap.spec.ts ----
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const ITEMS = [{ menu_item_id: "d0", name: "Veg thali", qty: 1, price_paise: 12500 }, { menu_item_id: "d1", name: "Rajma chawal", qty: 2, price_paise: 11000 }];
const iso = (ms: number) => new Date(NINE.getTime() + ms).toISOString();
const rich = (status: string, updated?: string) => ({ ...order(status, updated ?? iso(-120_000), iso(-600_000)), items: ITEMS, total_paise: 34500 });
type Net = Awaited<ReturnType<typeof setup>>;
async function start(page: Page, c: BrowserContext, nt: boolean, w: number, h: number, mut?: (n: Net) => void, orders: object[] = [], o: object = {}) {
  if (nt) await night(c); await page.clock.install({ time: NINE }); await page.setViewportSize({ width: w, height: h }); await routeImgs(c); await tiles(c);
  await c.route("https://img.test/**", (r) => r.fulfill({ path: IMG + r.request().url().split("/").pop(), contentType: "image/webp" }));
  const net = await setup(c, page, orders, o); net.state.menu = MENU.map((d) => ({ ...d })); Object.assign(net.state.kitchens[0], { opens_at: "00:00:00", closes_at: "23:59:00", phone: "9876543210" }); mut?.(net); await page.goto("/customer/"); return net;
}
const eta = (lo: number, hi: number, late = false) => ({ rider_lat: null, rider_lng: null, eta_lo_min: lo, eta_hi_min: hi, eta_late: late, updated_at: NINE.toISOString() });
const person = (n: Net) => { n.state.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" }; };

const dump = async (page: Page, sel: string, n: string) => { const s = await page.evaluate((sel) => { const w = (e: Element, d: number): string => { const t = [...e.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent!.trim()).filter(Boolean).join(" ").slice(0, 60); const c = e.getAttribute("class") || ""; const at = ["id", "role", "aria-label", "data-testid"].map((a) => e.getAttribute(a) ? ` ${a}=${e.getAttribute(a)}` : "").join(""); return "  ".repeat(d) + e.tagName.toLowerCase() + (c ? "." + c.replace(/ /g, ".") : "") + at + (t ? ` "${t}"` : "") + "\n" + (e.tagName === "svg" || d > 8 ? "" : [...e.children].map((k) => w(k, d + 1)).join("")); }; const e = document.querySelector(sel); return e ? w(e, 0) : "NONE " + sel; }, sel); fs.writeFileSync(`${Z}/dom-${n}.txt`, s); await page.screenshot({ path: `${Z}/raw-${n}.png` }); };
test("probe filter dish", async ({ page, context }) => { await start(page, context, false, 412, 915); await page.getByRole("button", { name: "Filter the menu" }).click(); await page.waitForTimeout(500); await dump(page, ".ui-sheet-back", "014"); await page.getByRole("button", { name: "Show dishes" }).click(); await page.waitForTimeout(400); await page.getByRole("button", { name: "Rajma chawal details" }).click(); await page.waitForTimeout(500); await dump(page, ".ui-sheet-back", "015"); });
test("probe far", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["menu-far"](context, page, "/customer/"); await page.waitForTimeout(500); await dump(page, ".ui-sheet-back", "017a"); });
test("probe far no", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["menu-far-not-served"](context, page, "/customer/"); await page.waitForTimeout(500); await dump(page, ".ui-sheet-back", "017b"); });
test("probe locoff", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["location-off"](context, page, "/customer/"); await page.waitForTimeout(500); await dump(page, ".ui-sheet-back", "018"); });
test("probe deliver", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["deliver-recents"](context, page, "/customer/"); await page.waitForTimeout(500); await dump(page, "#root", "019"); await page.getByRole("button", { name: /^Edit or remove/ }).first().click(); await page.waitForTimeout(400); await dump(page, ".ui-sheet-back", "020"); });
test("probe bill swap", async ({ page, context }) => { const net = await start(page, context, false, 412, 915, person); await page.getByRole("button", { name: "Add Rajma chawal" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.waitForTimeout(900); await dump(page, "#root", "021"); await context.unroute("**/quote"); await context.route("https://test.supabase.co/functions/v1/quote", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: CORS }) : r.fulfill({ status: 422, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ok: false, error: "dish_sold_out", message: "Rajma chawal is sold out.", alternative: { menu_item_id: "d2", name: "Chhole chawal", price_paise: 11000, discount_paise: 1100 } }) }));
  net.state.menu = (net.state.menu as { id: string }[]).map((d) => (d.id === "d1" ? { ...d, available: false } : d)); net.push("UPDATE", { id: "d1", kitchen_id: "k-1", available: false }, "menu_items"); await page.getByRole("button", { name: "Swap it in" }).waitFor({ timeout: 20000 }); await page.waitForTimeout(400); await dump(page, ".ui-sheet-back", "022"); });
test("probe order", async ({ page, context }) => { await start(page, context, false, 412, 915, (n) => { n.state.tracking = eta(8, 14); n.state.riderCard = { name: "Rahul", phone: "9876500000" }; }, [rich("out_for_delivery")]); await page.getByRole("heading", { name: "Your order" }).waitFor(); await page.waitForTimeout(900); await dump(page, "#root", "023"); });
test("probe placed", async ({ page, context }) => { await start(page, context, false, 412, 915, undefined, [rich("placed")]); await page.getByRole("button", { name: "Cancel order" }).waitFor(); await page.waitForTimeout(600); await dump(page, "#root", "023a"); await page.getByRole("button", { name: "Cancel order" }).click(); await page.waitForTimeout(500); await dump(page, ".ui-sheet-back", "024"); });
test("probe delivered", async ({ page, context }) => { const net = await start(page, context, false, 412, 915, (n) => { n.state.supportPhone = "9000000000"; }, [rich("out_for_delivery")]); await page.getByRole("heading", { name: "Your order" }).waitFor(); net.push("UPDATE", { ...rich("delivered", iso(60_000)), paid_by: "cash", delivered_at: iso(30_000) }); await page.getByRole("region", { name: "Order, delivered" }).waitFor({ timeout: 10000 }); await page.waitForTimeout(900); await dump(page, "#root", "025"); });
test("probe history", async ({ page, context }) => { await start(page, context, false, 412, 915, undefined, []); await page.getByRole("button", { name: "History" }).click(); await page.waitForTimeout(600); await dump(page, "#root", "028b"); });
test("probe orders", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["orders"](context, page, "/customer/"); await page.waitForTimeout(600); await dump(page, "#root", "028"); });
test("probe you", async ({ page, context }) => { await start(page, context, false, 412, 915, person); await page.getByRole("button", { name: /^You/ }).click(); await page.waitForTimeout(700); await dump(page, "#root", "029"); await page.getByRole("button", { name: "Edit delivery details" }).click(); await page.waitForTimeout(400); await dump(page, "#root", "030"); await page.getByRole("button", { name: "Cancel" }).click(); await page.getByRole("button", { name: /Sign out of this phone/ }).click(); await page.waitForTimeout(400); await dump(page, ".ui-sheet-back", "031"); await page.getByRole("button", { name: "Stay signed in" }).click(); await page.getByRole("button", { name: /Help us improve/ }).click(); await page.waitForTimeout(400); await dump(page, ".ui-sheet-back", "033"); });
test("probe declined", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["declined"](context, page, "/customer/"); await page.waitForTimeout(600); await dump(page, "#root", "027"); });
test("probe cancelled", async ({ page, context }) => { await page.clock.install({ time: NINE }); await page.setViewportSize({ width: 412, height: 915 }); await STEPS["cancelled"](context, page, "/customer/"); await page.waitForTimeout(600); await dump(page, "#root", "026"); });
