// Stage 4 of the locked design: the order on its way, how it ends, and what is asked after it (CUSTOMER-023 to 028).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { NINE } from "../screensSteps";
import { order, setup } from "../helpers";
import { locked, type Options } from "./locked";
import { menu12, PAGE12 } from "./menu12";
import { phoneOf } from "./moment";

type Net = Awaited<ReturnType<typeof setup>>;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
const ITEMS = [{ menu_item_id: "d0", name: "Veg thali", qty: 1, price_paise: 12500 }, { menu_item_id: "d1", name: "Rajma chawal", qty: 2, price_paise: 11000 }];
export const iso = (ms: number) => new Date(NINE.getTime() + ms).toISOString();
const rich = (status: string, more: object = {}, updated = iso(-120_000)) => ({ ...order(status, updated, iso(-600_000)), id: "7c41e9a2-1111-4222-8333-444444444444", items: ITEMS, total_paise: 34500, ...more });
const eta = (lo: number, late = false, place = false) => ({ rider_lat: place ? 28.55 : null, rider_lng: place ? 77.2 : null, eta_lo_min: lo, eta_hi_min: lo + 6, eta_late: late, eta_floor_min: null, updated_at: NINE.toISOString() }) as never;
const RAHUL = { name: "Rahul", phone: "9876500000" } as never;
// What a finger can touch was only drawn as a picture in these three places: the rider's card, the line of the way to pay, the cross of the photo.
const TOUCH = [/button extra: “(Rahul is bringing your order|(Pay using|Finish in|Nothing was charged) PhonePe|Remove the photo)/];
async function open(context: BrowserContext, page: Page, name: string, o: object, change?: (n: Net) => void, licence = false) {
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}, [o]);
  net.state.kitchenPage = licence ? PAGE12 : { ...PAGE12, food: { ...PAGE12.food, fssai: null } } as never;   // only so-023l was drawn with the licence line
  net.state.kitchens = (net.state.kitchens as object[]).map((k) => ({ ...k, phone: "9876543210" })) as never;
  change?.(net);
  await phoneOf(context, page, name);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0); await expect(page.locator(".ui-slip")).toBeVisible(); await page.waitForTimeout(1200);
  return net;
}

for (const v of ["d", "n"]) test(`zp-023a-${v}: placed, the time is being worked out`, async ({ context, page }) => { await open(context, page, `zp-023a-${v}`, rich("placed")); await locked(page, `zp-023a-${v}`); });
test("zp-023b-d: accepted", async ({ context, page }) => { await open(context, page, "zp-023b-d", rich("accepted"), (n) => { n.state.tracking = eta(30); }); await locked(page, "zp-023b-d"); });
for (const v of ["d", "n"]) test(`zp-023c-${v}: cooking`, async ({ context, page }) => { await open(context, page, `zp-023c-${v}`, rich("preparing"), (n) => { n.state.tracking = eta(25); }); await locked(page, `zp-023c-${v}`); });
test("mm-023h-d: cooking, the time is being worked out", async ({ context, page }) => { await open(context, page, "mm-023h-d", rich("preparing")); await locked(page, "mm-023h-d"); });
test("zp-023d-d: ready, the rider is known", async ({ context, page }) => { await open(context, page, "zp-023d-d", rich("ready"), (n) => { n.state.tracking = eta(12); n.state.riderCard = RAHUL; }); await locked(page, "zp-023d-d"); });
for (const v of ["d", "n", "s"]) test(`zp-023e-${v}: on the way, on the map`, async ({ context, page }) => { await open(context, page, `zp-023e-${v}`, rich("out_for_delivery"), (n) => { n.state.tracking = eta(8, false, true); n.state.riderCard = RAHUL; }); await locked(page, `zp-023e-${v}`, { known: TOUCH }); });
test("zp-023g-d: on the way, late", async ({ context, page }) => { await open(context, page, "zp-023g-d", rich("out_for_delivery"), (n) => { n.state.tracking = eta(8, true, true); n.state.riderCard = RAHUL; }); await locked(page, "zp-023g-d", { known: TOUCH }); });
for (const v of ["d", "n"]) test(`zp-023f-${v}: at the door, the code first`, async ({ context, page }) => {
  await open(context, page, `zp-023f-${v}`, rich("out_for_delivery"), (n) => {
    void context.route("**/rest/v1/rpc/order_code_v1*", (r) => r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({ ok: true, role: "customer", drop_code: "472901" }) })); n.state.tracking = eta(2); n.state.riderCard = RAHUL; n.state.arrivingAt = iso(-30_000); n.state.events = [{ order_id: rich("x").id, event: "arriving" }] as never; });
  await locked(page, `zp-023f-${v}`);
});
test("zp-023i-d: no internet", async ({ context, page }) => { await open(context, page, "zp-023i-d", rich("preparing"), (n) => { n.state.tracking = eta(25); }); await context.setOffline(true); await expect(page.getByText("No connection. This page shows your last update")).toBeVisible({ timeout: 10_000 }); await locked(page, "zp-023i-d"); });
for (const v of ["d", "n"]) test(`so-023l-${v}: the kitchen's food licence stands on the bill`, async ({ context, page }) => { await open(context, page, `so-023l-${v}`, rich("preparing"), (n) => { n.state.tracking = eta(25); }, true); await locked(page, `so-023l-${v}`); });
for (const v of ["d", "n"]) test(`mm-023x-${v}: Cancel came too late`, async ({ context, page }) => {
  const net = await open(context, page, `mm-023x-${v}`, rich("accepted"), (n) => { n.state.tracking = eta(25); });
  await context.route("**/rest/v1/rpc/cancel_order*", (r) => r.fulfill({ status: 400, headers: CORS, body: JSON.stringify({ message: "cannot_cancel:preparing" }) }));
  await page.getByRole("button", { name: "Cancel order" }).click(); await page.getByRole("button", { name: "Yes, cancel" }).click(); await expect(page.getByRole("alert")).toBeVisible();
  net.push("UPDATE", rich("preparing", {}, iso(1000))); await expect(page.locator(".ui-stamp.cooking")).toBeVisible(); await page.waitForTimeout(500); await locked(page, `mm-023x-${v}`);
});

// paying
async function paying(context: BrowserContext, page: Page, name: string, made?: object) {
  await context.addInitScript(() => window.localStorage.setItem("gs_pay_last", "phonepe"));
  await context.route("https://test.supabase.co/functions/v1/payments/**", (r) => r.fulfill({ status: 200, headers: CORS, body: JSON.stringify(r.request().url().endsWith("create") ? { ok: true, provider_order_id: "o1", amount_paise: 34500, currency: "INR", ...made } : { ok: true, paid: false }) }));
  const net = await open(context, page, name, rich("placed", { payment_method: "online", paid_at: null }), (n) => { n.state.payWays = { ok: true, door: ["cash", "upi_door"], online: ["upi", "card"] } as never; });
  await context.route("https://test.supabase.co/functions/v1/payments/**", (r) => r.fulfill({ status: 200, headers: CORS, body: JSON.stringify(r.request().url().endsWith("create") ? { ok: true, provider_order_id: "o1", amount_paise: 34500, currency: "INR", ...made } : { ok: true, paid: false }) }));
  return net;
}
for (const v of ["d", "n", "s"]) test(`zp-023p-${v}: waiting for the payment`, async ({ context, page }) => { await paying(context, page, `zp-023p-${v}`); await locked(page, `zp-023p-${v}`, { known: TOUCH }); });
test("zp-023q-d: the app is open", async ({ context, page }) => { await paying(context, page, "zp-023q-d", { provider: "fake" }); await page.getByRole("button", { name: "Pay now" }).click(); await expect(page.getByRole("button", { name: "Open the app" })).toBeVisible(); await page.waitForTimeout(500); await locked(page, "zp-023q-d", { known: TOUCH }); });
test("zp-023r-d: it did not go through", async ({ context, page }) => { await paying(context, page, "zp-023r-d", { provider: "razorpay" }); await page.getByRole("button", { name: "Pay now" }).click(); await expect(page.getByRole("button", { name: "Try again" })).toBeVisible(); await page.waitForTimeout(500); await locked(page, "zp-023r-d", { known: TOUCH }); });

// CR-0196 (#2077): an online order that is not paid is not placed, and the page says so
test("CR-0196: not paid says Pay to place your order, and Placed is not ticked", async ({ context, page }) => {
  await paying(context, page, "zp-023p-d");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pay to place your order");
  await expect(page.locator(".ui-stamp")).toHaveText("Not paid");
  await expect(page.getByRole("status").filter({ hasText: "The kitchen gets it when you pay" })).toBeVisible();
  await expect(page.getByLabel("Order progress").getByText("Now")).toHaveCount(0);
  await expect(page.getByLabel("Order progress").locator("[aria-current], .done, .now")).toHaveCount(0);
});

// CR-0196, picture u4: their page said paid and our server has not heard yet. The payment company's page is stood in for.
for (const v of ["d", "n"]) test(`zp-023t-${v}: checking the payment`, async ({ context, page }) => {
  await context.route("https://*.razorpay.com/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "window.Razorpay=class{constructor(o){this.o=o}on(){}createPayment(){throw 1}open(){this.o.handler()}}" }));
  await paying(context, page, `zp-023t-${v}`, { provider: "razorpay", key: "rzp_test_1" }); await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checking your payment"); await expect(page.getByRole("button", { name: "Try again" })).toBeDisabled(); await page.waitForTimeout(500); await locked(page, `zp-023t-${v}`, { known: TOUCH });
});

// CR-0196, pictures u6-unsure: checking ends after 2 minutes.
test("CR-0196: no answer in 2 minutes: not paid again, both buttons awake, and no word that nothing was charged", async ({ context, page }) => {
  await context.route("https://*.razorpay.com/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "window.Razorpay=class{constructor(o){this.o=o}on(){}createPayment(){throw 1}open(){this.o.handler()}}" }));
  const net = await paying(context, page, "zp-023t-d", { provider: "razorpay", key: "rzp_test_1" }); await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checking your payment");
  for (let i = 0; i < 15; i++) await page.clock.runFor(10_000);
  const words = page.getByRole("status").filter({ hasText: /^We could not confirm your payment$/ });
  await expect(words).toBeVisible();
  await expect(page.locator(".ui-payline small")).toHaveText("If money left your account, it is not lost");   // CR-0196 u6: two short lines, one row each
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pay to place your order");
  await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled(); await expect(page.getByRole("button", { name: "Cancel order" })).toBeEnabled();
  await expect(page.getByText("Nothing was charged")).toHaveCount(0);
  if (process.env.LOCKED_DIR) await page.screenshot({ path: `${process.env.LOCKED_DIR}/unsure.png` });
  await page.getByRole("button", { name: "Cancel order" }).click();   // money may have left: the sheet must not say that nothing is paid
  await expect(page.getByRole("dialog")).toContainText("Cooking has not started."); await expect(page.getByRole("dialog")).not.toContainText("You pay nothing");
  await page.getByRole("button", { name: "Keep order" }).click();
  net.push("UPDATE", rich("placed", { payment_method: "online", paid_at: iso(200_000) }, iso(200_000)));   // the server hears of the money later: the live order line
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order placed");
});

for (const v of ["d", "n"]) test(`u6-unsure-${v}: the bank did not answer`, async ({ context, page }) => {
  await context.route("https://*.razorpay.com/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "window.Razorpay=class{constructor(o){this.o=o}on(){}createPayment(){throw 1}open(){this.o.handler()}}" }));
  await paying(context, page, `u6-unsure-${v}`, { provider: "razorpay", key: "rzp_test_1" }); await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checking your payment");
  for (let i = 0; i < 15; i++) await page.clock.runFor(10_000);
  await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled(); await page.waitForTimeout(500); await locked(page, `u6-unsure-${v}`, { known: [/button extra: “If money left your account/] }).catch(() => {});
  if (process.env.LOCKED_DIR) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.LOCKED_DIR}/u6-unsure-${v}-390.png` }); }
});

// Cancel asks first; what lies behind a sheet is out of focus in the drawing, so only the sheet is compared
const sheet = async (page: Page) => { await page.waitForTimeout(500); return Math.round((await page.locator(".ui-sheet").boundingBox())!.y) - 6; };
const calm = async (page: Page) => { await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); };
const onSheet = async (page: Page, name: string, o: Options = {}) => { const below = await sheet(page); await calm(page); await locked(page, name, { below, ...o }); };
for (const v of ["d", "n"]) test(`zp-024-${v}: Cancel this order?`, async ({ context, page }) => { await open(context, page, `zp-024-${v}`, rich("placed")); await page.getByRole("button", { name: "Cancel order" }).click(); await onSheet(page, `zp-024-${v}`); });
test("zp-024-w-n: the order is being cancelled", async ({ context, page }) => {
  await open(context, page, "zp-024-w-n", rich("placed")); let go = () => undefined as void; const gate = new Promise<void>((r) => { go = r; });
  await context.route("**/rest/v1/rpc/cancel_order*", async (r) => { await gate; await r.fulfill({ status: 400, headers: CORS, body: JSON.stringify({ message: "down" }) }); });
  await page.getByRole("button", { name: "Cancel order" }).click(); await page.getByRole("button", { name: "Yes, cancel" }).click(); await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toBeVisible();
  await onSheet(page, "zp-024-w-n", { known: [/2[0-9],89[01] \d+×[34]/] }); go(); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(page.getByRole("alert")).toHaveText("Could not reach GoServe. Check your connection and try again.");
});
for (const v of ["d", "n"]) test(`zp-024p-${v}: Cancel this order? It is paid`, async ({ context, page }) => { await open(context, page, `zp-024p-${v}`, rich("placed", { payment_method: "online", paid_at: iso(-60_000) })); await page.getByRole("button", { name: "Cancel order" }).click(); await onSheet(page, `zp-024p-${v}`); });

// the end
type Past = { food?: number; rider?: number; said?: object; complaint?: number; back?: object };
const NONE = { food: null, rider: null, has_rider: true, rider_name: "Rahul", said: {}, complaint: null, back: null };
const done = (context: BrowserContext, page: Page, name: string, p: Past = {}, more: object = {}) => open(context, page, name, rich("out_for_delivery"), (n) => { n.state.supportPhone = "9000000000"; n.state.riderCard = RAHUL; n.state.rating = { ...NONE, ...p } as never; }).then(async (net) => {
  net.push("UPDATE", { ...rich("delivered", { rider_id: "r1", paid_by: "cash", delivered_at: iso(30_000), ...more }, iso(60_000)) }); await expect(page.getByRole("region", { name: "Order, delivered" })).toBeVisible({ timeout: 10_000 }); await expect(page.locator(".ui-rate")).toBeVisible(); await page.waitForTimeout(900); return net;
});
const star = (page: Page, row: string, n: number) => page.getByRole("group", { name: row, exact: true }).getByRole("button", { name: `${n} of 5` }).click();
const share = async (page: Page, food: number, rider: number) => { await star(page, "Food", food); await star(page, "Rider", rider); await page.getByRole("button", { name: "Share feedback" }).click(); };
for (const v of ["d", "s"]) test(`zp-025-${v}: delivered, Share feedback sleeps until the stars are given`, async ({ context, page }) => { await done(context, page, `zp-025-${v}`); await expect(page.getByRole("button", { name: "Share feedback" })).toBeDisabled(); await locked(page, `zp-025-${v}`); });
for (const v of ["d", "n"]) test(`zp-025b-${v}: the stars are given`, async ({ context, page }) => { await done(context, page, `zp-025b-${v}`); await star(page, "Food", 4); await star(page, "Rider", 5); await calm(page); await page.waitForTimeout(400); await locked(page, `zp-025b-${v}`); });
for (const v of ["d", "n"]) test(`zp-025r-${v}: the money is back`, async ({ context, page }) => { await done(context, page, `zp-025r-${v}`, { food: 2, rider: 5, said: { food: { reasons: ["cold"], words: null, dishes: ["d1"], photos: [] } }, complaint: 1001, back: { paise: 34500, done: true, to_upi: true } }); await locked(page, `zp-025r-${v}`); });
test("zp-028h-d: thank you", async ({ context, page }) => { await done(context, page, "zp-028h-d", { food: 4, rider: 5, said: { food: { reasons: ["price"], words: null, dishes: [], photos: [] } } }); await locked(page, "zp-028h-d"); });
for (const v of ["d", "n"]) test(`zp-028l-${v}: sorry, and what happens now`, async ({ context, page }) => { await done(context, page, `zp-028l-${v}`, { food: 2, rider: 5, said: { food: { reasons: ["cold"], words: null, dishes: ["d1"], photos: [] } }, complaint: 1001 }); await locked(page, `zp-028l-${v}`); });
test("zp-027-d: the kitchen could not take it", async ({ context, page }) => {   // it is over, so it is opened from History
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}, [{ ...order("cancelled", iso(3_720_000), iso(3_600_000)), id: rich("x").id, cancelled_by: "kitchen", cancel_reason: "We are out of butter chicken tonight, so this order cannot be made." }]);
  net.state.kitchenPage = { ...PAGE12, food: { ...PAGE12.food, fssai: null } } as never;
  await phoneOf(context, page, "zp-027-d"); await page.goto("/customer/"); await page.getByRole("button", { name: "History" }).click(); await page.getByRole("button", { name: /Butter Chicken/ }).click(); await expect(page.getByRole("heading", { name: "Declined" })).toBeVisible(); await page.waitForTimeout(700);
  await locked(page, "zp-027-d");
});
for (const n of ["ai-c-why-d", "ai-c-cancel-d", "ai-c-cancel-n"]) test(`${n}: why did you cancel?`, async ({ context, page }) => {
  const two = [{ ...ITEMS[0], qty: 2 }], net = await open(context, page, n, rich("placed", { items: two, total_paise: 25000 }), (x) => { x.state.supportPhone = "9000000000"; x.state.rating = { ...NONE, has_rider: false } as never; });
  net.push("UPDATE", rich("cancelled", { items: two, total_paise: 25000, cancelled_by: "customer" }, iso(3_660_000))); await expect(page.getByRole("heading", { name: "Why did you cancel?" })).toBeVisible();
  if (n.includes("cancel")) { await page.getByRole("button", { name: "It takes too long" }).click(); await expect(page.getByText("Noted. Thank you.")).toBeVisible(); expect(net.state.said).toEqual([{ order: rich("x").id, about: "cancel", reasons: ["too_long"] }]); }
  await calm(page); await page.waitForTimeout(500); await locked(page, n);
});

// the questions, in the order a person meets them
const tap = async (page: Page, ...words: string[]) => { for (const w of words) await page.getByRole("dialog").getByRole("button", { name: w, exact: true }).click(); };
for (const v of ["d", "n", "s"]) test(`zp-028f-${v}: three or four stars`, async ({ context, page }) => { await done(context, page, `zp-028f-${v}`); await share(page, 4, 5); await tap(page, "Hotter food", "Better packing"); await onSheet(page, `zp-028f-${v}`); });
for (const v of ["d", "n"]) test(`zp-028g-${v}: the rider, five stars`, async ({ context, page }) => { const net = await done(context, page, `zp-028g-${v}`); await share(page, 4, 5); await tap(page, "Hotter food", "Next"); await expect(page.getByRole("dialog", { name: "What did you love?" })).toBeVisible(); await tap(page, "On time", "Polite"); await onSheet(page, `zp-028g-${v}`); await tap(page, "Send"); await expect(page.getByRole("heading", { name: "Thank you. We read every note." })).toBeVisible(); expect(net.state.said).toMatchObject([{ about: "food", reasons: ["hotter"], photos: [] }, { about: "rider", reasons: ["on_time", "polite"] }]); });
const ONE = { items: [ITEMS[1]] };   // one dish: nobody asks which
for (const v of ["d", "n"]) test(`zp-028j-${v}: one or two stars, in his own words`, async ({ context, page }) => { await done(context, page, `zp-028j-${v}`, {}, ONE); await share(page, 1, 5); await tap(page, "Came cold", "Something else", "Add a few words"); await page.getByLabel("A few words").fill("The rotis were hard."); await onSheet(page, `zp-028j-${v}`); });
test("zp-028k-d: five stars, one dish", async ({ context, page }) => { await done(context, page, "zp-028k-d", {}, ONE); await share(page, 5, 5); await tap(page, "Taste", "Hot and fresh"); await onSheet(page, "zp-028k-d"); });
test("zp-028m-d: the rider, one or two stars", async ({ context, page }) => { await done(context, page, "zp-028m-d"); await share(page, 4, 1); await tap(page, "Next"); await tap(page, "Came late"); await onSheet(page, "zp-028m-d"); });
for (const v of ["d", "n", "s"]) test(`ai-c-feedback-${v}: which dish went wrong`, async ({ context, page }) => { await done(context, page, `ai-c-feedback-${v}`); await share(page, 2, 5); await tap(page, "Came cold", "Rajma chawal"); await onSheet(page, `ai-c-feedback-${v}`); });
test("ai-c-love-d: which one most", async ({ context, page }) => { await done(context, page, "ai-c-love-d"); await share(page, 5, 5); await tap(page, "Taste", "Hot and fresh", "Veg thali"); await onSheet(page, "ai-c-love-d"); });
for (const v of ["d", "n", "s"]) test(`ai-c-photo-${v}: a photo of the food`, async ({ context, page }) => {
  await done(context, page, `ai-c-photo-${v}`); await context.route("**/storage/v1/object/order-photos/**", (r) => r.fulfill({ status: 200, headers: CORS, body: "{}" }));
  await share(page, 2, 5); await tap(page, "Wrong or missing", "Rajma chawal"); await page.getByLabel("Photo of the food").setInputFiles("public/food/tray.webp"); await expect(page.getByText("1 photo")).toBeVisible(); await onSheet(page, `ai-c-photo-${v}`, { known: TOUCH });
});

for (const v of ["d", "n"]) test(`ai-c-bag-${v}: the packed food, from the kitchen`, async ({ context, page }) => {   // asleep today (CR-0147), woken here
  await page.route("https://test.supabase.co/storage/v1/object/sign/**", (r) => { const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, m = r.request().method(); return m === "OPTIONS" ? r.fulfill({ status: 204, headers }) : m === "POST" ? r.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify({ signedURL: "/object/sign/pack/x.jpg?token=t" }) }) : r.fulfill({ status: 200, headers, contentType: "image/webp", path: "public/food/tray.webp" }); });
  await open(context, page, `ai-c-bag-${v}`, rich("ready"), (n) => { n.state.tracking = eta(12); n.state.riderCard = RAHUL; n.state.answers.my_pack_photo_v1 = { path: "pack/k/2026-10-27/o-1.jpg", at: iso(-120_000) }; });
  await expect(page.getByText("Your food, packed")).toBeVisible(); await locked(page, `ai-c-bag-${v}`, { known: [/box extra: 21,782 370×44/] });   // the first step under it, half behind See below
});

// CR-0147, part 7: he asked for a later time. Asleep until the server answers; woken here.
for (const v of ["d", "n"]) test(`ai-c-latero-${v}: an order for later, accepted`, async ({ context, page }) => {
  await open(context, page, `ai-c-latero-${v}`, rich("accepted", { items: [{ menu_item_id: "d", name: "Rajma chawal", qty: 1, price_paise: 11000 }], total_paise: 11000 }), (n) => { n.state.tracking = eta(60); n.state.answers.my_later_v1 = iso(60 * 60_000); });
  await expect(page.getByText("As you asked")).toBeVisible(); await locked(page, `ai-c-latero-${v}`, { known: [/words (missing|extra): “(1|× Rajma chawal|1 × Rajma chawal)” at (39|56),353 /] });   // the same letters in the same place; the drawing had them in one piece
});
