// Design review, goal G-02 (owner, 10 Dec 2026): card CR-0024, one shared scroll cue for every app, and card CR-0025, the grey buttons on the bill.
// CR-0024: every box that hides 48 px or more shows a 12 px shadow on its visible edge while anything is below, and "See below" docked on what it
// meets when the screen opens; the strip goes after the first scroll; a tap scrolls to the screen's target; a box under 48 px or under a sheet gets nothing.
// CR-0025: the one action that fixes the bill is the filled button; a waiting main button shows a 1 px edge inside in Day.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup, order } from "./helpers";
import { STEPS, NINE } from "./screensSteps";   // bill-kitchen-changed, the clock

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const dish = (id: string, name: string, category: string, veg: boolean, rupees: number) => ({ id, name, price_paise: rupees * 100, image_url: null, image_credit: null, veg, category, available: true, description: null });
const MENU = [dish("m1", "Butter Chicken", "Mains", false, 340), dish("m2", "Dal Makhani", "Mains", true, 240), dish("m3", "Chole Bhature", "Mains", true, 130), dish("b1", "Amritsari Kulcha", "Breads", true, 90), dish("r1", "Veg Fried Rice", "Rice", true, 150), dish("s1", "Samosa (2)", "Snacks", true, 40),
  dish("w1", "Gulab Jamun (2)", "Sweets", true, 60), dish("k1", "Masala Chai", "Drinks", true, 30), dish("k2", "Sweet Lassi", "Drinks", true, 80), dish("b2", "Aloo Parantha", "Breads", true, 70), dish("t1", "Veg Thali", "Thali", true, 199), dish("t2", "Non-veg Thali", "Thali", false, 279)].sort((a, b) => a.name.localeCompare(b.name));
const KITCHEN = [{ id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: "9876543210", pin_codes: ["110016"], open: true, active: true, opens_at: "00:00:00", closes_at: "23:59:00" }];
const ITEMS = [{ menu_item_id: "t1", name: "Veg Thali", qty: 1, price_paise: 19900 }, { menu_item_id: "m2", name: "Dal Makhani", qty: 2, price_paise: 24000 }];
const rich = (status: string) => ({ ...order(status, new Date(NINE.getTime() - 120_000).toISOString(), new Date(NINE.getTime() - 600_000).toISOString()), items: ITEMS, total_paise: 67900 });
const strip = (page: Page) => page.locator(".ui-cue-strip").filter({ visible: true });
const shadow = (page: Page) => page.locator(".ui-cue-shadow").filter({ visible: true });
const box = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!;

async function tracker(context: BrowserContext, page: Page) {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install({ time: NINE });
  const net = await setup(context, page, [rich("out_for_delivery")]);
  net.state.menu = MENU; net.state.kitchens = KITCHEN; net.state.riderCard = { name: "Rahul", phone: "9876500000" };
  net.state.arrivingAt = new Date(NINE.getTime() - 30_000).toISOString();
  net.state.tracking = { rider_lat: null, rider_lng: null, eta_lo_min: 2, eta_hi_min: 5, eta_late: false, updated_at: NINE.toISOString() };
  await context.route("**/rest/v1/rpc/order_code_v1*", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ ok: true, role: "customer", drop_code: "472901" }) }));
  await page.goto("/customer/");
  await page.getByTestId("delivery-code").waitFor({ state: "attached" });
}

test("CR-0024 the tracker on a short phone: the shadow and See below sit on the Call the rider bar and cover nothing", async ({ page, context }) => {
  await tracker(context, page);
  await expect(strip(page)).toHaveCount(1);
  await expect(strip(page)).toHaveText("See below");
  const list = page.locator(".ui-scroll").first();
  const edge = (await box(list)).y + (await box(list)).height;   // the list ends on the bar: the edge
  const s = await box(strip(page)), sh = await box(shadow(page));
  expect(Math.round(s.y + s.height)).toBe(Math.round(edge));
  expect(Math.round(s.height)).toBe(36);
  expect(Math.round(sh.y + sh.height)).toBe(Math.round(s.y));   // the shadow sits on top of the strip
  expect(Math.round(sh.height)).toBe(12);
  await expect(list).toHaveAttribute("data-cue-strip", "");
  // the code is below the edge: nothing else points to it
  expect((await box(page.getByTestId("delivery-code"))).y).toBeGreaterThan(edge);
});

test("CR-0024 after the first scroll the strip goes and the shadow stays; at the end nothing shows", async ({ page, context }) => {
  await tracker(context, page);
  await expect(strip(page)).toHaveCount(1);
  const list = page.locator(".ui-scroll").first();
  await list.evaluate((b) => b.scrollBy({ top: 120 }));
  await expect(strip(page)).toHaveCount(0);
  await expect(shadow(page)).toHaveCount(1);
  await list.evaluate((b) => b.scrollTo({ top: b.scrollHeight }));
  await expect(shadow(page)).toHaveCount(0);
  await list.evaluate((b) => b.scrollBy({ top: -150 }));   // on the way up the shadow comes back, the strip does not
  await expect(shadow(page)).toHaveCount(1);
  await expect(strip(page)).toHaveCount(0);
});

test("CR-0024 a tap on See below brings the delivery code into view", async ({ page, context }) => {
  await tracker(context, page);
  const list = page.locator(".ui-scroll").first();
  const edge = (await box(list)).y + (await box(list)).height;
  await strip(page).click();
  await expect.poll(async () => { const c = await box(page.getByTestId("delivery-code")); return c.y + c.height <= edge; }).toBe(true);
  await expect(strip(page)).toHaveCount(0);
});

test("CR-0024 the bill with no price: See below sits on top of the note, not across it", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install({ time: NINE });
  const net = await setup(context, page, [], { quote: false } as never); net.state.menu = MENU; net.state.kitchens = KITCHEN;
  await context.route("https://test.supabase.co/functions/v1/quote", (route) => route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: CORS }) : route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ok: false }) }));
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Veg Thali" }).click(); await page.getByRole("button", { name: /View bill/ }).click();
  await page.getByLabel("Phone").fill("9876543210"); await page.getByText("No price yet").waitFor({ timeout: 15000 });
  const note = page.locator(".bill-foot .ui-bar-note");
  await expect(note).toBeVisible();
  await expect(strip(page)).toHaveCount(1);
  const s = await box(strip(page)), n = await box(note);
  expect(Math.abs(s.y + s.height - n.y)).toBeLessThanOrEqual(1);
});

test("CR-0024 the live-order capsule rides 12 px above See below on the menu", async ({ page, context }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.clock.install({ time: NINE });
  const net = await setup(context, page, [rich("preparing")]); net.state.menu = MENU; net.state.kitchens = KITCHEN;
  net.state.tracking = { rider_lat: null, rider_lng: null, eta_lo_min: 25, eta_hi_min: 35, eta_late: false, updated_at: NINE.toISOString() };
  await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();
  await page.getByRole("button", { name: "Back to menu" }).click();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
  await expect(strip(page)).toHaveCount(1);
  const cap = page.locator(".ui-capsule");
  await expect(cap).toBeVisible();
  await expect.poll(async () => Math.round((await box(strip(page))).y - ((await box(cap)).y + (await box(cap)).height))).toBe(12);
});

test("CR-0024 the kitchen's busy list shows See below, and nothing while an order's sheet is open over it", async ({ page, context }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const hex = (i: number) => (0x10a0aaaa + i * 4369).toString(16).slice(0, 8);
  const NAMES = ["Rahul Verma", "Meera Kapoor", "Priya Nair", "Karan Mehta", "Asha Rao", "Vikram Singh", "Neha Gupta", "Arjun Das"];
  const orders = NAMES.map((n, i) => ({ ...order("placed"), id: `${hex(i)}-0000-0000-0000-000000000000`, created_at: new Date(Date.now() - (2 + i * 3) * 60_000).toISOString(), customer_name: n,
    items: [{ menu_item_id: `x${i}`, name: "Veg thali", qty: 2, price_paise: 18000 }, { menu_item_id: `y${i}`, name: "Tandoori Roti", qty: 4, price_paise: 2000 }] }));
  const net = await setup(context, page, orders); net.state.kitchen = "k-1";
  await page.goto("/kitchen/");
  await page.getByText("Veg thali").first().waitFor();
  const list = page.locator(".ui-scroll.ui-tickets");
  await expect(list).toHaveAttribute("data-cue", "orders");
  await expect(strip(page)).toHaveCount(1);
  await page.getByRole("button", { name: `Open ticket ${hex(0)}` }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
  await expect(shadow(page)).toHaveCount(0);
});

test("CR-0024 Night: the words are lime on the colour of what the list meets", async ({ page, context }) => {
  await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* storage off */ } });
  await tracker(context, page);
  await expect(strip(page)).toHaveCount(1);
  const c = await strip(page).evaluate((e) => ({ color: getComputedStyle(e).color, primary: (() => { const i = document.createElement("i"); i.style.color = "var(--md-primary)"; document.body.append(i); const v = getComputedStyle(i).color; i.remove(); return v; })() }));
  expect(c.color).toBe(c.primary);
  await expect(shadow(page)).toHaveClass(/is-night/);
});

test("CR-0025 the bill with a dish the kitchen does not make: Take it out is filled, Fix the bill first shows its edge", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await STEPS["bill-kitchen-changed"](context, page, "/customer/");
  const take = page.getByRole("button", { name: "Take it out" });
  const fix = page.getByRole("button", { name: "Fix the bill first" });
  await expect(take).toBeVisible(); await expect(fix).toBeDisabled();
  const t = await take.evaluate((b) => ({ bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color }));
  const prim = await page.evaluate(() => { const i = document.createElement("i"); i.style.color = "var(--md-primary)"; document.body.append(i); const v = getComputedStyle(i).color; i.remove(); return v; });
  expect(t.bg).toBe(prim);
  const f = await fix.evaluate((b) => ({ shadow: getComputedStyle(b).boxShadow, h: b.getBoundingClientRect().height }));
  expect(f.shadow).toMatch(/inset/);
  expect(f.shadow).toMatch(/1px/);
  expect(Math.round(f.h)).toBe(56);   // the size does not change
});
