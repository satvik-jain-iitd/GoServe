// G-02 card CR-0024 as LOCKED (10 Dec): current and expected pictures at 2x, drawn with the sweep's own v4 drawing (review/sweep/measure.ts FINAL):
// a 12 px edge shadow and "See below" docked on whatever the list meets. Untouched build (:4181), for the picture only. Not part of the repo.
import { test, type Page, type Browser } from "@playwright/test";
import fs from "node:fs";
import { setup, order } from "/home/claude/work/app-asis/tests/e2e/helpers";
import { NINE } from "/home/claude/work/app-asis/tests/e2e/screensSteps";
import { FINAL } from "/home/claude/work/review/sweep/measure";
const OUT = "/home/claude/work/review/cue4"; fs.mkdirSync(OUT, { recursive: true });
const facts: Record<string, unknown> = {}; const save = () => fs.writeFileSync(`${OUT}/facts-${process.pid}.json`, JSON.stringify(facts, null, 1));
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const ctx = (b: Browser, w: number, h: number) => b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
const dish = (id: string, name: string, category: string, veg: boolean, rupees: number) => ({ id, name, price_paise: rupees * 100, image_url: null, image_credit: null, veg, category, available: true, description: null });
const MENU = [dish("m1", "Butter Chicken", "Mains", false, 340), dish("m2", "Dal Makhani", "Mains", true, 240), dish("m3", "Chole Bhature", "Mains", true, 130), dish("b1", "Amritsari Kulcha", "Breads", true, 90), dish("r1", "Veg Fried Rice", "Rice", true, 150), dish("s1", "Samosa (2)", "Snacks", true, 40),
  dish("w1", "Gulab Jamun (2)", "Sweets", true, 60), dish("k1", "Masala Chai", "Drinks", true, 30), dish("k2", "Sweet Lassi", "Drinks", true, 80), dish("b2", "Aloo Parantha", "Breads", true, 70), dish("t1", "Veg Thali", "Thali", true, 199), dish("t2", "Non-veg Thali", "Thali", false, 279)].sort((a, b) => a.name.localeCompare(b.name));
const KITCHEN = [{ id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: "9876543210", pin_codes: ["110016"], open: true, active: true, opens_at: "00:00:00", closes_at: "23:59:00" }];
const ITEMS = [{ menu_item_id: "t1", name: "Veg Thali", qty: 1, price_paise: 19900 }, { menu_item_id: "m2", name: "Dal Makhani", qty: 2, price_paise: 24000 }];
const rich = (status: string) => ({ ...order(status, new Date(NINE.getTime() - 120_000).toISOString(), new Date(NINE.getTime() - 600_000).toISOString()), items: ITEMS, total_paise: 67900 });
const hex = (i: number) => (0x10a0aaaa + i * 4369).toString(16).slice(0, 8);
const oid = (i: number) => `${hex(i)}-0000-0000-0000-000000000000`;
const ago = (min = 0) => new Date(Date.now() - min * 60_000).toISOString();
const NAMES = ["Rahul Verma", "Meera Kapoor", "Priya Nair", "Karan Mehta", "Asha Rao", "Vikram Singh", "Neha Gupta", "Arjun Das", "Sana Khan", "Rohit Jain", "Divya Iyer", "Imran Ali", "Pooja Sethi", "Nikhil Bose"];
const LINES = [[["Veg thali", 2, 18000], ["Tandoori Roti", 4, 2000]], [["Butter Chicken", 1, 34000]], [["Dal Makhani", 1, 24000], ["Amritsari Kulcha", 2, 9000]], [["Chole Bhature", 2, 13000]], [["Non-veg thali", 1, 27900]], [["Veg Fried Rice", 1, 15000], ["Masala Chai", 2, 3000]]];
const lines = (i: number) => LINES[i % LINES.length].map(([name, qty, p]) => ({ menu_item_id: `x${i}`, name, qty, price_paise: p }));

const rectOf = (page: Page, sel: string) => page.evaluate((sel) => { const r = document.querySelector(sel)!.getBoundingClientRect(); const t = Math.max(0, r.top); return [r.left, t, r.width, Math.min(innerHeight, r.bottom) - t].map(Math.round); }, sel);
const clear = (page: Page) => page.evaluate(() => { document.querySelectorAll(".rv-cue").forEach((e) => e.remove()); document.querySelectorAll<HTMLElement>(".rv-lifted").forEach((e) => { e.style.transform = ""; e.classList.remove("rv-lifted"); }); });
async function snap(page: Page, name: string) { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${name}.png`, animations: "disabled" }); }
// draw the locked cue on the box, take the picture, keep what it found
async function draw(page: Page, sel: string, name: string, phase?: string) {
  await clear(page); const rects = [await rectOf(page, sel)];
  const d = await page.evaluate(FINAL, { rects, v2: false, v3: false, v4: true, phase }); facts[name] = d; await snap(page, name);
  // the strip's words against its own fill
  facts[`${name}_strip`] = await page.evaluate(() => { const p = [...document.querySelectorAll<HTMLElement>(".rv-cue")].find((e) => e.textContent?.includes("See below")); if (!p) return null; const cs = getComputedStyle(p); const r = p.getBoundingClientRect(); return { rect: [r.x, r.y, r.width, r.height].map(Math.round), color: cs.color, fill: cs.backgroundColor, font: `${cs.fontWeight} ${cs.fontSize}` }; });
  await clear(page); save();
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
    const k = night ? "trk-night" : "trk";
    await snap(page, `${k}-cur`); await draw(page, ".ui-scroll", `${k}-exp`);
    if (!night) {
      await draw(page, ".ui-scroll", "trk-scrolled", "scrolled");   // after the first scroll: the strip has gone, the shadow stays
      await page.evaluate(() => { document.querySelector(".ui-scroll")!.scrollTop = 0; });
      await page.evaluate(() => document.querySelector('[data-testid="delivery-code"]')!.scrollIntoView({ block: "end" }));   // a tap on See below: the code comes into view
      await page.evaluate(() => { const b = document.querySelector(".ui-scroll")!; b.scrollTop += 16; }); await page.waitForTimeout(200);
      await draw(page, ".ui-scroll", "trk-tap", "after");
    }
    await context.close();
  }
});

test("bill with no price, 360 x 640: the edge is the note's top", async ({ browser }) => {
  const context = await ctx(browser, 360, 640); const page = await context.newPage();
  const net = await setup(context, page, [], { quote: false }); net.state.menu = MENU; net.state.kitchens = KITCHEN;
  await context.route("https://test.supabase.co/functions/v1/quote", (route) => route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: CORS }) : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ok: false }) }));
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Veg Thali" }).click(); await page.getByRole("button", { name: /View bill/ }).click();
  await page.getByLabel("Phone").fill("9876543210"); await page.getByText("No price yet").waitFor({ timeout: 15000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
  await snap(page, "bill-cur"); await draw(page, ".ui-scroll", "bill-exp"); await context.close();
});

test("menu, 412 x 915, and the closed menu at 360 x 640", async ({ browser }) => {
  for (const [w, h, closed] of [[412, 915, false], [360, 640, true]] as const) {
    const context = await ctx(browser, w, h); const page = await context.newPage();
    await page.clock.install({ time: NINE });
    const net = await setup(context, page, []); net.state.menu = MENU; net.state.kitchens = closed ? [{ ...KITCHEN[0], open: false }] : KITCHEN;
    await page.goto("/customer/"); await (closed ? page.getByText("Closed", { exact: true }) : page.getByRole("button", { name: "Add Butter Chicken" })).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
    const k = closed ? "closed" : "menu"; await snap(page, `${k}-cur`); await draw(page, ".ui-scroll", `${k}-exp`);
    if (!closed) { await page.evaluate(() => document.documentElement.setAttribute("data-theme", "night")); await page.waitForTimeout(300); await draw(page, ".ui-scroll", "menu-night-exp"); }
    await context.close();
  }
});

test("kitchen, 412 x 915: 8 new and 6 cooking", async ({ browser }) => {
  const context = await ctx(browser, 412, 915); const page = await context.newPage();
  const orders = [...Array(14)].map((_, i) => ({ ...order(i < 8 ? "placed" : "preparing"), id: oid(i), created_at: ago(2 + i * 3), customer_name: NAMES[i], items: lines(i), instructions: i % 5 === 0 ? "Less spicy please." : null }));
  const net = await setup(context, page, orders); net.state.kitchen = "k-1";
  await page.goto("/kitchen/"); await page.getByText("Veg thali").first().waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(600);
  await snap(page, "kn-cur"); await draw(page, ".ui-scroll.ui-tickets", "kn-exp");
  await page.getByRole("button", { name: "Cooking", exact: true }).click(); await page.waitForTimeout(700);
  await snap(page, "kc-cur"); await draw(page, ".ui-scroll.ui-tickets", "kc-exp");
  await context.close();
});

test("admin orders, 412 x 915: 22 orders", async ({ browser }) => {
  const context = await ctx(browser, 412, 915); const page = await context.newPage();
  const st = ["placed", "accepted", "preparing", "ready", "picked_up", "delivered", "cancelled"];
  const orders = [...Array(22)].map((_, i) => ({ ...order(st[i % st.length]), kitchen_id: "k", id: oid(i), created_at: ago(3 + i * 7), customer_name: NAMES[i % 12], customer_phone: "9876543210", total_paise: 18000 + i * 1500, items: lines(i) }));
  const net = await setup(context, page, orders); net.state.admin = true;
  net.state.kitchens = [{ id: "k", name: "Tau Ka Dhaba", address: "C-4, Lajpat Nagar II", phone: "9876500011", pin_codes: ["110024"], open: true, active: true, opens_at: "11:00:00", closes_at: "22:00:00" }] as never;
  await page.goto("/admin/"); await page.getByRole("heading", { name: "Live" }).waitFor().catch(() => {}); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
  await snap(page, "adm-cur"); await draw(page, ".ui-scroll.ui-orders", "adm-exp"); await context.close();
});
