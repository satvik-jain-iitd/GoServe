// Stage 3 of the locked design: the bill, how you pay, and a dish that is sold out (CUSTOMER-021 and 022).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { NINE, STEPS } from "../screensSteps";
import { locked } from "./locked";
import { menu12, MENU12 } from "./menu12";
import { phoneOf } from "./moment";

type Net = Awaited<ReturnType<typeof menu12>>;
const TITLE = [/type size: “Your bill” 24 → 22/, /words (moved|wider): “Your bill”/];   // the first bill pictures had a 24 px title; every later page, these bills too, has 22
const ROW = [/words (missing|extra): “(\d|× [A-Z][a-z]+ [Cc]h[a-z]+|\d × [A-Z][a-z]+ [Cc]h[a-z]+)” at (39|56),152 /];   // the same letters in the same place; the old page had them in two pieces
const SHEET = [/box missing: 0,(207|695) 412×/, /(edge|corner): 0,207 412×/];   // every sheet has since got one shape: 20 px corners and no line on top
const ASLEEP = [/type size: “Place order” 16 → 18/];
const asha = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" };
const ALL = { ok: true, door: ["cash", "upi_door"], online: ["upi", "card"] };
async function bill(context: BrowserContext, page: Page, name: string, o: { dishes?: Record<string, number>; known?: boolean; last?: string; ways?: object; change?: (n: Net) => void } = {}) {
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}); net.state.payWays = (o.ways ?? ALL) as never;
  if (o.known) net.state.customer = asha as never;
  o.change?.(net);
  if (o.last) await context.addInitScript((w) => window.localStorage.setItem("gs_pay_last", w), o.last);
  await phoneOf(context, page, name);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0);
  for (const [dish, n] of Object.entries(o.dishes ?? { "Rajma chawal": 2 })) { await page.getByRole("button", { name: `Add ${dish}` }).first().click(); for (let i = 1; i < n; i++) await page.getByRole("button", { name: `More ${dish}` }).first().click(); }
  await page.getByRole("button", { name: /View bill/ }).click(); await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  return net;
}
const still = async (page: Page) => { await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(500); };
const phone = (page: Page) => page.getByPlaceholder("10 digit number").fill("9876543210");
const pin = { alias: { "Hauz Khas Kitchen": "Hauz Khas Kitchen · 110016" }, known: ROW };   // these pictures were drawn on a phone that had no postal code yet

for (const name of ["v3-b-cash-d", "v3-b-pp-d", "v3-b-pp-n"]) test(`${name}: the bill`, async ({ context, page }) => {
  await bill(context, page, name, name.includes("-pp-") ? { last: "phonepe" } : {}); await phone(page); await still(page);
  await locked(page, name, { known: [...TITLE, ...ROW, ...SHEET] });
});
test("v3-b-note-d: a note for the kitchen", async ({ context, page }) => {
  await bill(context, page, "v3-b-note-d", { last: "phonepe" }); await phone(page);
  await page.getByRole("button", { name: "Add a note for the kitchen" }).click(); await expect(page.locator("#note")).toBeFocused(); await page.locator("#note").fill("Less spicy please"); await still(page); await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = 0; });
  await locked(page, "v3-b-note-d", { known: [...TITLE, ...ROW, ...SHEET] });
});
for (const name of ["v3-b-w-d", "v3-b-w-n"]) test(`${name}: placing the order`, async ({ context, page }) => {
  await bill(context, page, name, { last: "phonepe" }); await phone(page);
  await context.route("https://test.supabase.co/functions/v1/orders", () => new Promise(() => undefined));
  await page.getByRole("button", { name: "Place order ›" }).click(); await expect(page.getByRole("button", { name: "Place order ›" })).toHaveAttribute("aria-busy", "true"); await page.waitForTimeout(700);
  await locked(page, name, { known: [...TITLE, ...ROW, /box (missing|extra): 20,891 /, /20,89\d \d+×[34]/] });   // how far the moving line has come
});
for (const name of ["v3-b-sheet-d", "v3-b-sheet-n", "v3-b-sheet-360"]) test(`${name}: every way to pay`, async ({ context, page }) => {
  await bill(context, page, name, { last: "phonepe" }); await phone(page); await page.getByRole("button", { name: /^Pay using PhonePe/ }).click(); await page.waitForTimeout(700);
  await locked(page, name, { known: [...TITLE, ...ROW, ...SHEET] });
});
test("v3-b-door-d: with paying now off, the two ways at the door alone", async ({ context, page }) => {
  await bill(context, page, "v3-b-door-d", { ways: { ...ALL, online: [] } }); await phone(page); await page.getByRole("button", { name: /^Pay using Cash at the door/ }).click(); await page.waitForTimeout(700);
  await locked(page, "v3-b-door-d", { known: [...TITLE, ...ROW, ...SHEET] });
});
for (const name of ["zp-021a-d", "zp-021a-n"]) test(`${name}: no number yet`, async ({ context, page }) => { await bill(context, page, name, { dishes: { "Rajma chawal": 1 } }); await still(page); await locked(page, name, pin); });
for (const name of ["zp-021t-d", "zp-021t-n", "zp-021e-d", "zp-021e-n"]) test(`${name}: ${name.includes("21t") ? "the price is being worked out" : "no answer"}`, async ({ context, page }) => {
  const mode = { hold: name.includes("21t") };
  await context.addInitScript(() => undefined);
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, { quote: false }); net.state.payWays = ALL as never; net.state.customer = asha as never;
  await context.route("https://test.supabase.co/functions/v1/quote", (r) => (r.request().method() === "OPTIONS" ? r.fallback() : mode.hold ? new Promise<void>(() => undefined) : r.fulfill({ status: 500, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: "{\"ok\":false}" })));
  await phoneOf(context, page, name); await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0);
  await page.getByRole("button", { name: "Add Rajma chawal" }).click(); await page.getByRole("button", { name: /View bill/ }).click();
  if (mode.hold) await expect(page.getByTestId("bill-total")).toHaveText("Thinking…"); else await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 15_000 });
  await still(page); await locked(page, name, { alias: { ...pin.alias, "Place order": "Place order ›" }, known: [...ROW, ...ASLEEP] });   // Place order keeps its words, asleep or awake (CR-0076); this one picture had left out the arrow
});
for (const name of ["zp-021d-d", "zp-021d-n"]) test(`${name}: an empty bill`, async ({ context, page }) => {
  await page.clock.install({ time: NINE }); await menu12(context, page);
  await context.addInitScript(() => window.localStorage.setItem("gs-draft", JSON.stringify({ step: "bill", cart: {}, address: "Flat 4, Green Park", name: "", phone: "" })));
  await phoneOf(context, page, name); await page.goto("/customer/"); await expect(page.getByText("Nothing on it yet")).toBeVisible(); await still(page); await locked(page, name, pin);
});
for (const name of ["v3-b-here-d", "v3-b-here-n"]) test(`${name}: the place is new`, async ({ context, page }) => {
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5593, longitude: 77.2066 });
  await context.addInitScript(() => { window.localStorage.setItem("gs-pin", "110016"); window.localStorage.setItem("gs-place", JSON.stringify({ address: "Where you are now", pin: "110016", lat: 28.5593, lng: 77.2066, house: "", landmark: "", confirmed: false, id: null, near: "Green Park" })); });
  await bill(context, page, name); await phone(page); await still(page);
  await locked(page, name, { known: [...TITLE, ...ROW, ...(name.endsWith("-n") ? [/^colour: .* → (70,82,74|38,53,40|69,101,78)\/1$/, /^(ground|edge): (20,116 372|39,278 103)×/, /^icon colour: 20,106/] : [])] });   // this Night picture is older than CR-0102: the receipt is white paper since
});
for (const name of ["mm-021h-d", "mm-021h-n"]) test(`${name}: far from the address`, async ({ context, page }) => {
  await page.clock.install({ time: NINE }); await phoneOf(context, page, name); await STEPS["bill-far"](context, page, "/customer/"); await phone(page).catch(() => undefined); await still(page); await locked(page, name, pin);
});
for (const name of ["mm-021f-d", "mm-021f-n"]) test(`${name}: the first order, with the gift`, async ({ context, page }) => { await bill(context, page, name, { dishes: { "Rajma chawal": 1 }, known: true, change: (n) => { n.state.gift = 10000; } }); await still(page); await locked(page, name, pin); });
for (const name of ["mm-021r-d", "mm-021r-n"]) test(`${name}: the kitchen closed, the bill is kept`, async ({ context, page }) => {
  const net = await bill(context, page, name, { dishes: { "Rajma chawal": 1 }, known: true });
  Object.assign(net.state.kitchens[0], { open: false, opens_at: "11:00:00", closes_at: "22:00:00" }); net.push("UPDATE", net.state.kitchens[0], "kitchens");
  await expect(page.getByText("The kitchen closed just now. It opens at 11 am.")).toBeVisible({ timeout: 10_000 }); await still(page); await locked(page, name, pin);
});
for (const name of ["zp-021g-d", "zp-021g-n"]) test(`${name}: the kitchen changed, one dish is not made there`, async ({ context, page }) => {
  await page.clock.install({ time: NINE }); await phoneOf(context, page, name); await STEPS["bill-kitchen-changed"](context, page, "/customer/"); await still(page); await locked(page, name, { alias: { "Saket Kitchen": "Saket Kitchen · 110017" } });
});

// 022: the dishes of the pictures. Their one line of words is shorter than on the menu.
const sold = (...ids: string[]) => (n: Net) => { n.state.menu = MENU12.map((d) => ({ ...d, description: d.id === "d2" ? "Spiced chhole, rice, chutney" : d.id === "d4" ? "Dal khichdi, papad, ghee" : d.description })); void ids; };
const out = (net: Net, ...ids: string[]) => { net.state.menu = (net.state.menu as { id: string }[]).map((d) => (ids.includes(d.id) ? { ...d, available: false } : d)); for (const d of net.state.menu as { id: string }[]) if (ids.includes(d.id)) net.push("UPDATE", d, "menu_items"); };
const three = { "Veg thali": 1, "Rajma chawal": 2, "Kadhi chawal": 1 };
const PHOTO = [/photo (missing|extra|moved)/, /button extra: “Change (Rajma|Kadhi) chawal”/, /words wider: “₹(99|81)” 33.6 → 25.2/, ...ASLEEP];   // Change is a real button, not only a word; the drawing had a blank after ₹99
for (const [n, dishes, gone, answers] of [["a", { "Veg thali": 1, "Rajma chawal": 2 }, ["d1"], []], ["b", three, ["d1", "d3"], []], ["c", three, ["d1", "d3"], [/^Swap it in: Chhole/]], ["d", three, ["d1", "d3"], [/^Swap it in: Chhole/, /^Take it out: Kadhi/]], ["e", { "Veg thali": 1, "Kadhi chawal": 1 }, ["d3"], []]] as const) for (const v of ["d", "n", "s"]) {
  const name = `zp-022${n}-${v}`;
  if (v === "s" && n === "e") continue;
  test(`${name}: sold out`, async ({ context, page }) => {
    const net = await bill(context, page, name, { dishes, known: true, change: (x) => { sold()(x); if (n === "e") x.state.menu = (x.state.menu as { id: string }[]).map((d) => (["d0", "d3"].includes(d.id) ? d : { ...d, veg: false })); if (n === "e") x.state.menu = (x.state.menu as { id: string }[]).map((d) => (d.id === "d0" ? { ...d, veg: false } : d)); } });
    out(net, ...gone); await expect(page.getByRole("heading", { name: n === "e" ? "Kadhi chawal is sold out" : "Rajma chawal is sold out" })).toBeVisible({ timeout: 10_000 });
    for (const a of answers) await page.getByRole("button", { name: a }).click();
    await still(page); await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = 0; });
    await locked(page, name, { alias: { ...pin.alias, "Place order": "Place order ›" }, known: v === "s" ? [...PHOTO, /box (missing|extra): (20,116 320|39,371 103)×/] : PHOTO });   // on a short phone the drawing laid the question over the receipt; here the receipt ends above it and scrolls
  });
}

// CR-0147, part 7: a busy kitchen offers a later half hour. Asleep until the server answers; woken here. The drawing shows it after the tap on the later one.
const BUSY = { now: NINE.toISOString(), state: "slow", waiting: 5, riders: 2, hours: { open: true, active: true, opensAt: null, closesAt: null }, booked: {}, nowMin: 45 };
for (const v of ["d", "n"]) test(`ai-c-later-${v}: now, or in about an hour`, async ({ context, page }) => {
  await bill(context, page, `ai-c-later-${v}`, { dishes: { "Rajma chawal": 1 }, known: true, change: (n) => { n.state.answers.later_offer_v1 = { ...BUSY, now: new Date(NINE.getTime() + 5 * 60_000).toISOString() }; } });
  await page.getByRole("button", { name: /^In about 1 hour/ }).click(); await still(page);
  await locked(page, `ai-c-later-${v}`, { ...pin, known: [...ROW, /button extra: “(Now, 45 min|In about 1 hour)”/] });   // the drawing painted the two answers
});
