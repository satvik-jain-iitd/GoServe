// G-02 scroll cue C, card CR-0024: current and expected pictures, and measured facts, from the UNTOUCHED build (:4181). Not part of the repo.
// The expected pictures draw cue C on top of the real screens for the picture only: the fade as a mask on the box, the pill as a fixed button. Nothing in the app is changed.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import fs from "node:fs";
import { setup, order } from "/home/claude/work/app-asis/tests/e2e/helpers";
import { STEPS, NINE } from "/home/claude/work/app-asis/tests/e2e/screensSteps";
const OUT = "/home/claude/work/review/cue"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const ctx = (b: Browser, w: number, h: number) => b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });

// The repo's own seeded menu (as the plan sweep): 12 dishes, 7 categories.
const dish = (id: string, name: string, category: string, veg: boolean, rupees: number) => ({ id, name, price_paise: rupees * 100, image_url: null, image_credit: null, veg, category, available: true, description: null });
const MENU = [dish("m1", "Butter Chicken", "Mains", false, 340), dish("m2", "Dal Makhani", "Mains", true, 240), dish("m3", "Chole Bhature", "Mains", true, 130), dish("b1", "Amritsari Kulcha", "Breads", true, 90), dish("r1", "Veg Fried Rice", "Rice", true, 150), dish("s1", "Samosa (2)", "Snacks", true, 40),
  dish("w1", "Gulab Jamun (2)", "Sweets", true, 60), dish("k1", "Masala Chai", "Drinks", true, 30), dish("k2", "Sweet Lassi", "Drinks", true, 80), dish("b2", "Aloo Parantha", "Breads", true, 70), dish("t1", "Veg Thali", "Thali", true, 199), dish("t2", "Non-veg Thali", "Thali", false, 279)].sort((a, b) => a.name.localeCompare(b.name));
const KITCHEN = [{ id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: "9876543210", pin_codes: ["110016"], open: true, active: true, opens_at: "00:00:00", closes_at: "23:59:00" }];
const ITEMS = [{ menu_item_id: "t1", name: "Veg Thali", qty: 1, price_paise: 19900 }, { menu_item_id: "m2", name: "Dal Makhani", qty: 2, price_paise: 24000 }];
const rich = (status: string) => ({ ...order(status, new Date(NINE.getTime() - 120_000).toISOString(), new Date(NINE.getTime() - 600_000).toISOString()), items: ITEMS, total_paise: 67900 });

// A busy evening (as the plan sweep's busy spec), a little busier in the kitchen: 8 new and 6 cooking.
const hex = (i: number) => (0x10a0aaaa + i * 4369).toString(16).slice(0, 8);
const oid = (i: number) => `${hex(i)}-0000-0000-0000-000000000000`;
const ago = (min = 0) => new Date(Date.now() - min * 60_000).toISOString();
const NAMES = ["Rahul Verma", "Meera Kapoor", "Priya Nair", "Karan Mehta", "Asha Rao", "Vikram Singh", "Neha Gupta", "Arjun Das", "Sana Khan", "Rohit Jain", "Divya Iyer", "Imran Ali", "Pooja Sethi", "Nikhil Bose"];
const LINES = [[["Veg thali", 2, 18000], ["Tandoori Roti", 4, 2000]], [["Butter Chicken", 1, 34000]], [["Dal Makhani", 1, 24000], ["Amritsari Kulcha", 2, 9000]], [["Chole Bhature", 2, 13000]], [["Non-veg thali", 1, 27900]], [["Veg Fried Rice", 1, 15000], ["Masala Chai", 2, 3000]]];
const lines = (i: number) => LINES[i % LINES.length].map(([name, qty, p]) => ({ menu_item_id: `x${i}`, name, qty, price_paise: p }));

// ---- cue C, drawn for the picture only ----
type Cue = { box: string; words?: string; count?: string; target?: string; edgeOnly?: boolean; plain?: boolean };   // default edge: the frosted strip; plain: the mask fade
const DRAW = (o: Cue) => {
  document.querySelectorAll(".rv-pill,#rv-cue,.rv-frost").forEach((e) => e.remove());
  const st = document.createElement("style"); st.id = "rv-cue";
  st.textContent = `[data-rv-fade]{-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(to bottom,#000 calc(100% - 48px),transparent)}
.rv-pill{position:fixed;z-index:60;transform:translateX(-50%);box-sizing:border-box;display:flex;align-items:center;gap:6px;height:40px;padding:0 16px 0 12px;border-radius:999px;border:1px solid var(--md-outline);background:var(--gs-raised);color:var(--md-primary);font:600 15px/1 var(--gs-font);letter-spacing:0;white-space:nowrap;box-shadow:0 6px 16px -6px color-mix(in srgb, var(--gs-ink-green) 45%, transparent)}
.rv-pill svg{flex:none}`;
  document.head.append(st);
  const box = document.querySelector<HTMLElement>(o.box)!; const r = box.getBoundingClientRect();
  const more = box.scrollTop + box.clientHeight < box.scrollHeight - 1;
  box.toggleAttribute("data-rv-fade", more && !o.edgeOnly && !!o.plain);
  if (more && !o.edgeOnly && !o.plain) {   // the strip: a clean fade into the colour it meets (no blur, no tint of its own)
    const cx = r.left + r.width / 2, edge = r.bottom;
    let el = edge + 3 < innerHeight ? document.elementFromPoint(r.left + 4, edge + 3) : null; let c = "";
    while (el && !c) { const btn = el.closest("button, a, input, [role=button], .ui-btn"); if (btn) { el = btn.parentElement; continue; }
      const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > 0.05)) c = `rgb(${m[0]}, ${m[1]}, ${m[2]})`; el = el.parentElement; }
    c = c || getComputedStyle(document.documentElement).getPropertyValue("--md-background").trim();
    const g = document.createElement("div"); g.className = "rv-frost"; g.dataset.to = c;
    Object.assign(g.style, { position: "fixed", zIndex: "59", pointerEvents: "none", left: `${r.left}px`, width: `${r.width}px`, top: `${r.bottom - 48}px`, height: "48px",
      background: `linear-gradient(to bottom, color-mix(in srgb, ${c} 0%, transparent) 0%, color-mix(in srgb, ${c} 35%, transparent) 40%, color-mix(in srgb, ${c} 80%, transparent) 75%, ${c} 100%)` });
    document.body.append(g);
  }
  let words = o.words;
  if (o.count) { const hidden = [...box.querySelectorAll(o.count)].filter((e) => e.getBoundingClientRect().top >= r.bottom - 48).length; /* its first line is under the fade or below the edge */ words = hidden ? (o.words ?? `${hidden} more below`) : undefined; }
  if (o.target) { const t = document.querySelector(o.target)!.getBoundingClientRect(); if (t.top < r.bottom - 48) words = undefined; }
  if (words && more) {
    const p = document.createElement("button"); p.className = "rv-pill"; p.type = "button";
    p.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg><span>${words}</span>`;
    p.style.left = `${r.left + r.width / 2}px`; p.style.top = `${r.bottom - 12 - 40}px`; document.body.append(p);
  }
};
const CLEAR = () => { document.querySelectorAll(".rv-pill,#rv-cue,.rv-frost").forEach((e) => e.remove()); document.querySelectorAll("[data-rv-fade]").forEach((e) => e.removeAttribute("data-rv-fade")); };

// what the box hides and what the edge shows, read from the page
const read = (page: Page, sel: string, extra: { count?: string; target?: string } = {}) => page.evaluate(({ sel, extra }) => {
  const box = document.querySelector<HTMLElement>(sel)!; const r = box.getBoundingClientRect();
  const out: Record<string, unknown> = { box: sel, rect: [r.x, r.y, r.width, r.height].map(Math.round), below: Math.round(box.scrollHeight - box.clientHeight - box.scrollTop),
    dataMore: box.hasAttribute("data-more"), dataScrolled: box.hasAttribute("data-scrolled"), scrollTop: Math.round(box.scrollTop) };
  if (extra.count) { const all = [...box.querySelectorAll(extra.count)]; out.items = all.length; out.whollyHidden = all.filter((e) => e.getBoundingClientRect().top >= r.bottom - 1).length; out.headUnderFade = all.filter((e) => e.getBoundingClientRect().top >= r.bottom - 48).length; out.topsFromEdge = all.map((e) => Math.round(e.getBoundingClientRect().top - r.bottom)); out.partly = all.filter((e) => { const q = e.getBoundingClientRect(); return q.top < r.bottom - 1 && q.bottom > r.bottom + 1; }).length; }
  if (extra.target) { const t = document.querySelector(extra.target); if (t) { const q = t.getBoundingClientRect(); out.target = { sel: extra.target, top: Math.round(q.top), belowEdge: Math.round(q.top - r.bottom), words: (t.textContent || "").trim().slice(0, 60) }; } }
  const foot = [...document.querySelectorAll(".ui-tabs, .ui-bottom, .ui-sticky.float.bill-foot")].map((e) => ({ cls: (e as HTMLElement).className.split(" ").slice(0, 3).join("."), lip: getComputedStyle(e, "::before").opacity, lipH: getComputedStyle(e, "::before").height }));
  out.footLips = foot; out.noglass = document.documentElement.classList.contains("gs-noglass");
  return out;
}, { sel, extra });

const pill = (page: Page) => page.evaluate(() => {
  const p = document.querySelector<HTMLElement>(".rv-pill"); if (!p) return null; const r = p.getBoundingClientRect(); const cs = getComputedStyle(p);
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => s.match(/[\d.]+/g)!.slice(0, 3).map(Number);
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const page = rgb(getComputedStyle(document.body).backgroundColor === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).getPropertyValue("--md-background").trim().replace(/^#(..)(..)(..)$/, (_, a, b, c) => `rgb(${parseInt(a, 16)},${parseInt(b, 16)},${parseInt(c, 16)})`) : getComputedStyle(document.body).backgroundColor);
  return { words: p.textContent, rect: [r.x, r.y, r.width, r.height].map(Math.round), font: `${cs.fontWeight} ${cs.fontSize}`, text: ratio(rgb(cs.color), rgb(cs.backgroundColor)), edgeOnPage: ratio(rgb(cs.borderTopColor), page), fill: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, page };
});

async function snap(page: Page, name: string) { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${name}.png`, animations: "disabled" }); }

async function openMenu(context: BrowserContext, page: Page, mutate?: (net: Awaited<ReturnType<typeof setup>>) => void, orders: object[] = []) {
  await page.clock.install({ time: NINE });
  const net = await setup(context, page, orders); net.state.menu = MENU; net.state.kitchens = KITCHEN; mutate?.(net);
  await page.goto("/customer/"); return net;
}

test("tracker, delivery code, 360 x 640, Day and Night", async ({ browser }) => {
  for (const night of [false, true]) {
    const context = await ctx(browser, 360, 640); const page = await context.newPage();
    if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
    await page.clock.install({ time: NINE });
    const net = await setup(context, page, [rich("out_for_delivery")]);
    net.state.menu = MENU; net.state.kitchens = KITCHEN; net.state.riderCard = { name: "Rahul", phone: "9876500000" };
    net.state.arrivingAt = new Date(NINE.getTime() - 30_000).toISOString();
    net.state.events = [{ order_id: (rich("x") as { id: string }).id, event: "arriving" }];
    net.state.tracking = { rider_lat: null, rider_lng: null, eta_lo_min: 2, eta_hi_min: 5, eta_late: false, updated_at: NINE.toISOString() };
    await context.route("**/rest/v1/rpc/order_code_v1*", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ ok: true, role: "customer", drop_code: "472901" }) }));
    await page.goto("/customer/"); await page.getByTestId("delivery-code").waitFor({ state: "attached" }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
    const cue: Cue = { box: ".ui-scroll", words: "See below", target: '[data-testid="delivery-code"]' };   // owner, 10 Dec: one static wording everywhere
    const k = night ? "trk-night" : "trk";
    if (!night) { facts.trk_rest = await read(page, ".ui-scroll", { target: cue.target }); await snap(page, "trk-cur"); }
    await page.evaluate(DRAW, cue); facts[`${k}_pill`] = await pill(page); await snap(page, `${k}-exp`);
    await page.evaluate(DRAW, { ...cue, plain: true }); await snap(page, `${k}-fade`); await page.evaluate(DRAW, cue);
    if (!night) {
      // a tap on the pill: the code comes into view at the bottom of the box; the pill goes
      await page.evaluate(() => document.querySelector('[data-testid="delivery-code"]')!.scrollIntoView({ block: "end" }));
      await page.evaluate(() => { const b = document.querySelector(".ui-scroll")!; b.scrollTop += 16; });   // 16 px of air under the code
      await page.waitForTimeout(200); facts.trk_after = await read(page, ".ui-scroll", { target: cue.target });
      await page.evaluate(DRAW, cue); await snap(page, "trk-tap");
      await page.evaluate(CLEAR); await page.evaluate(() => { const b = document.querySelector(".ui-scroll")!; b.scrollTop = b.scrollHeight; }); await page.waitForTimeout(200);
      facts.trk_end = await read(page, ".ui-scroll"); await page.evaluate(DRAW, cue); await snap(page, "trk-end");
    }
    save(); await context.close();
  }
});

test("menu, 412 x 915: rich, and the bill's lip at rest", async ({ browser }) => {
  const context = await ctx(browser, 412, 915); const page = await context.newPage();
  await openMenu(context, page); await page.getByRole("button", { name: "Add Butter Chicken" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
  facts.menu_rest = await read(page, ".ui-scroll"); await snap(page, "menu-cur");
  await page.evaluate(DRAW, { box: ".ui-scroll" }); await snap(page, "menu-exp");
  // after one scroll the frosted lip over the tabs shows (story 1899): read it
  await page.evaluate(CLEAR); await page.evaluate(() => { document.querySelector(".ui-scroll")!.scrollTop = 400; }); await page.waitForTimeout(400);
  facts.menu_scrolled = await read(page, ".ui-scroll"); await snap(page, "menu-scrolled-cur");
  save(); await context.close();
});

test("menu closed, 360 x 640: the edge falls on bare page", async ({ browser }) => {
  const context = await ctx(browser, 360, 640); const page = await context.newPage();
  await openMenu(context, page, (net) => { net.state.kitchens = [{ ...KITCHEN[0], open: false }]; });
  await page.getByText("Closed", { exact: true }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
  facts.closed_rest = await read(page, ".ui-scroll"); await snap(page, "closed-cur");
  await page.evaluate(DRAW, { box: ".ui-scroll" }); await snap(page, "closed-fade");
  await page.evaluate(DRAW, { box: ".ui-scroll", words: "See below" }); facts.closed_pill = await pill(page); await snap(page, "closed-pill");
  save(); await context.close();
});

test("bill, 360 x 640: the lip over the foot at rest", async ({ browser }) => {
  const context = await ctx(browser, 360, 640); const page = await context.newPage();
  await page.clock.install({ time: NINE });
  await STEPS["bill-far"](context, page, "/customer/"); await page.waitForTimeout(600);
  facts.bill_rest = await read(page, ".ui-scroll"); await snap(page, "bill-cur");
  save(); await context.close();
});

test("kitchen, 412 x 915: 8 new and 6 cooking", async ({ browser }) => {
  const context = await ctx(browser, 412, 915); const page = await context.newPage();
  const orders = [...Array(14)].map((_, i) => ({ ...order(i < 8 ? "placed" : "preparing"), id: oid(i), created_at: ago(2 + i * 3), customer_name: NAMES[i], items: lines(i), instructions: i % 5 === 0 ? "Less spicy please." : null }));
  const net = await setup(context, page, orders); net.state.kitchen = "k-1";
  await page.goto("/kitchen/"); await page.getByText("Veg thali").first().waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
  facts.kn_rest = await read(page, ".ui-scroll.ui-tickets", { count: ".ui-ticket" }); await snap(page, "kn-cur");
  await page.evaluate(DRAW, { box: ".ui-scroll.ui-tickets", count: ".ui-ticket", words: "See below" }); facts.kn_pill = await pill(page); await snap(page, "kn-exp");
  await page.evaluate(DRAW, { box: ".ui-scroll.ui-tickets", count: ".ui-ticket", words: "See below", plain: true }); await snap(page, "kn-fade");
  await page.evaluate(CLEAR);
  await page.getByRole("button", { name: "Cooking", exact: true }).click(); await page.waitForTimeout(700);
  facts.kc_rest = await read(page, ".ui-scroll.ui-tickets", { count: ".ui-ticket" }); await snap(page, "kc-cur");
  await page.evaluate(DRAW, { box: ".ui-scroll.ui-tickets", count: ".ui-ticket", words: "See below" }); facts.kc_pill = await pill(page); await snap(page, "kc-exp");
  await page.evaluate(DRAW, { box: ".ui-scroll.ui-tickets", count: ".ui-ticket", words: "See below", plain: true }); await snap(page, "kc-fade");
  save(); await context.close();
});

test("admin orders, 412 x 915: 22 orders", async ({ browser }) => {
  const context = await ctx(browser, 412, 915); const page = await context.newPage();
  const st = ["placed", "accepted", "preparing", "ready", "picked_up", "delivered", "cancelled"];
  const orders = [...Array(22)].map((_, i) => ({ ...order(st[i % st.length]), kitchen_id: "k", id: oid(i), created_at: ago(3 + i * 7), customer_name: NAMES[i % 12], customer_phone: "9876543210", total_paise: 18000 + i * 1500, items: lines(i) }));
  const net = await setup(context, page, orders); net.state.admin = true;
  net.state.kitchens = [{ id: "k", name: "Tau Ka Dhaba", address: "C-4, Lajpat Nagar II", phone: "9876500011", pin_codes: ["110024"], open: true, active: true, opens_at: "11:00:00", closes_at: "22:00:00" }] as never;
  await page.goto("/admin/"); await page.getByRole("heading", { name: "Live" }).waitFor().catch(() => {}); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
  facts.adm_rest = await read(page, ".ui-scroll.ui-orders"); await snap(page, "adm-cur");
  await page.evaluate(DRAW, { box: ".ui-scroll.ui-orders" }); await snap(page, "adm-exp");
  save(); await context.close();
});
