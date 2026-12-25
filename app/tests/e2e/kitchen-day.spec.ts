// The kitchen app as the cook uses it (CR-0105 to 0114): what a tap sends, what a refusal says, and that nothing gets lost. How it looks is held by locked/kitchen.spec.ts.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { order, scan as axeScan, setup } from "./helpers";
import { NINE } from "./screensSteps";

const at = (min: number) => new Date(NINE.getTime() + min * 60_000).toISOString(), id = (n: string) => `${n}-1111-4222-8333-444444444444`;
const it = (name: string, qty = 1) => ({ menu_item_id: `d-${name}`, name, qty, price_paise: 11000 });
const O = (n: string, st: string, ago: number, items: object[], o: object = {}) => ({ ...order(st, at(-ago), at(-ago)), id: id(n), items, instructions: null, accepted_at: at(-ago), ready_by: at(15), ...o });
const TWO = O("7c41e9a2", "placed", 6, [it("Veg thali", 2), it("Rajma chawal")]), ONE = O("7c42b0d1", "placed", 1, [it("Khichdi")]);
const READY = O("7c3d77e0", "ready", 21, [it("Veg thali")], { rider_id: "r-1" });
async function open(context: BrowserContext, page: Page, orders: object[], change?: (n: Awaited<ReturnType<typeof setup>>) => void) {
  await page.clock.install({ time: NINE });
  const net = await setup(context, page, orders as never);
  Object.assign(net.state, { kitchen: "k-1", clockAt: NINE.getTime(), pickupOn: true, anonymous: false, userEmail: "kitchen@example.com", riders: [{ user_id: "r-1", name: "Rahul", phone: "9000000001", online: true, lat: 28.57, lng: 77.21, updated_at: NINE.toISOString() }],
    menu: ["Veg thali", "Khichdi"].map((n) => ({ id: `d-${n}`, name: n, price_paise: 11000, image_url: null, veg: true, category: null, available: true, ran_out_at: null, kitchen_id: "k-1" })) });
  Object.assign(net.state.kitchens[0], { opens_at: "08:00:00", closes_at: "23:00:00", lat: 28.57, lng: 77.21 });
  await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => "granted" }); });
  change?.(net);
  await page.goto("/kitchen/"); await expect(page.locator(".ui-tabs")).toBeVisible();
  return net;
}
const tab = (page: Page, n: string) => page.locator(".ui-tabs").getByRole("button", { name: n }).click();
const sent = (net: Awaited<ReturnType<typeof setup>>, name: string) => net.calls.rpc.filter((r) => r.name === name).map((r) => r.body);
const slip = (page: Page, no: string) => page.getByRole("region", { name: `Order ${no}` });

test("KD1 Accept on the slip moves the order to Cooking; there is no page behind a slip", async ({ context, page }) => {
  const net = await open(context, page, [TWO, ONE]);
  await page.getByRole("button", { name: "Accept 7c41" }).click();
  await expect.poll(() => net.calls.status.length).toBe(1); expect(net.calls.status[0].body).toMatchObject({ action: "accept", order_id: TWO.id });
  await expect(page.getByRole("button", { name: /Open ticket/ })).toHaveCount(0);
});
test("KD2 no with one reason: the words are read first, the order goes, the dish leaves the menu", async ({ context, page }) => {
  const net = await open(context, page, [TWO, ONE]);
  await page.getByRole("button", { name: "Decline 7c41" }).click(); const box = page.getByRole("dialog"), no = box.getByRole("button", { name: "Decline 7c41" });
  await expect(no).toBeDisabled();
  await box.getByRole("button", { name: "A dish is sold out" }).click(); await expect(no).toBeDisabled();   // which one?
  await box.getByRole("button", { name: "Rajma chawal" }).click(); await box.getByRole("button", { name: "Veg thali" }).click();
  await expect(box.getByText("Sorry, Rajma chawal and Veg thali are sold out today, so we cannot make this order.")).toBeVisible();
  await box.getByRole("button", { name: "Veg thali" }).click(); await no.click();
  await expect(box).toHaveCount(0); await expect(slip(page, "7c41")).toHaveCount(0); await expect(slip(page, "7c42")).toBeVisible();
  expect(sent(net, "kitchen_decline_v1")).toEqual([{ p_order: TWO.id, p_code: "sold_out", p_dishes: ["d-Rajma chawal"], p_words: null }]);
});
test("KD3 the only dish of an order needs no second tap; Something else wants words", async ({ context, page }) => {
  const net = await open(context, page, [ONE]);
  await page.getByRole("button", { name: "Decline 7c42" }).click(); const box = page.getByRole("dialog"), no = box.getByRole("button", { name: "Decline 7c42" });
  await box.getByRole("button", { name: "A dish is sold out" }).click(); await expect(no).toBeEnabled();
  await box.getByRole("button", { name: "Something else" }).click(); await expect(no).toBeDisabled();
  await box.getByRole("textbox").fill("The   oven broke."); await expect(box.getByText("The customer reads")).toContainText("The customer reads"); await no.click();
  await expect(box).toHaveCount(0); expect(sent(net, "kitchen_decline_v1")).toEqual([{ p_order: ONE.id, p_code: "other", p_dishes: [], p_words: "The oven broke." }]);
});
test("KD4 a no that was not saved keeps the sheet, says so, and the same tap tries again", async ({ context, page }) => {
  const net = await open(context, page, [ONE], (n) => { n.state.kitchenDown = true; });
  await page.getByRole("button", { name: "Decline 7c42" }).click(); const box = page.getByRole("dialog"); await box.getByRole("button", { name: "Too many orders" }).click(); await box.getByRole("button", { name: "Decline 7c42" }).click();
  await expect(box.getByRole("alert")).toHaveText("Could not save. Try again.");
  net.state.kitchenDown = false; net.state.declineReply = { ok: false, error: "cannot_cancel", message: "This order is already cooking." }; await box.getByRole("button", { name: "Decline 7c42" }).click();
  await expect(box.getByRole("alert")).toHaveText("This order is already cooking.");
  await box.getByRole("button", { name: "Go back" }).click(); await expect(box).toHaveCount(0); await expect(slip(page, "7c42")).toBeVisible();
});
test("KD5 the phone's back closes the sheet, then leads to New", async ({ context, page }) => {
  await open(context, page, [ONE]); await tab(page, "Cooking"); await page.goBack(); await expect(page.getByRole("heading", { name: "New", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Decline 7c42" }).click(); await expect(page.getByRole("dialog")).toBeVisible(); await page.goBack(); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(slip(page, "7c42")).toBeVisible();
});
test("KD6 a step that was not saved says so on its own slip, and goes when it is saved", async ({ context, page }) => {
  const a = O("7c3e02cc", "preparing", 9, [it("Khichdi")]), net = await open(context, page, [a, O("7c3f11a8", "accepted", 8, [it("Veg thali")])], (n) => { n.state.reply = { status: 500, body: {} }; });
  await tab(page, "Cooking"); await page.getByRole("button", { name: "Ready 7c3e" }).click();
  await expect(slip(page, "7c3e").getByRole("alert")).toHaveText("Could not save. Tap Ready again."); await expect(slip(page, "7c3f").getByRole("alert")).toHaveCount(0);
  net.state.reply = { status: 200, body: { ok: true, order: { ...a, status: "ready", updated_at: at(1) } } }; await page.getByRole("button", { name: "Ready 7c3e" }).click();
  await expect(slip(page, "7c3e").getByRole("alert")).toHaveCount(0); await expect(slip(page, "7c3e").getByText("Looking for a rider")).toBeVisible();
});
test("KD7 a new order is told on Cooking and on Today, and the bar leads to it", async ({ context, page }) => {
  await open(context, page, [TWO, ONE]);
  for (const t of ["Cooking", "Today"]) { await tab(page, t); if (t === "Cooking") { await page.getByRole("button", { name: /2 new orders.*6 min/ }).click(); await expect(slip(page, "7c41")).toBeVisible(); } }
  await page.getByRole("button", { name: /2 new orders/ }).click(); await expect(slip(page, "7c41")).toBeVisible();
});
test("KD8 the rider's code: a wrong one empties the boxes, no answer keeps them and Try again sends them once more", async ({ context, page }) => {
  const codes: string[] = []; let answer: object | null = { ok: false, error: "wrong_code" };
  const net = await open(context, page, [READY]);
  await context.route("**/rest/v1/rpc/kitchen_handover_v1*", async (r) => { if (r.request().method() === "OPTIONS") return r.fallback(); codes.push(JSON.parse(r.request().postData() ?? "{}").p_code); return answer ? r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: JSON.stringify(answer) }) : r.abort(); });
  await tab(page, "Cooking"); await page.getByRole("button", { name: "Enter his code 7c3d" }).click(); const box = page.getByRole("dialog"), first = box.getByRole("textbox").first();
  await expect(box.getByRole("link", { name: /Call Rahul/ })).toHaveAttribute("href", "tel:9000000001");
  await page.keyboard.type("111111"); await expect(box.getByRole("alert")).toHaveText("That is not the code for this order. Ask him to read it again."); await expect(first).toHaveValue(""); await expect(first).toBeFocused();
  answer = null; await page.keyboard.type("475293"); await expect(box.getByRole("alert")).toHaveText("We could not check the code. Check your internet and try again."); await expect(first).toHaveValue("4");
  answer = { ok: true }; await box.getByRole("button", { name: "Try again" }).click(); await expect(page.getByText("Given to Rahul")).toBeVisible(); expect(codes).toEqual(["111111", "475293", "475293"]);
  await page.clock.runFor(2_000); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(slip(page, "7c3d")).toHaveCount(0); void net;
});
test("KD9 while the codes are switched off the slip has no button and says what to do", async ({ context, page }) => { await open(context, page, [READY], (n) => { n.state.pickupOn = false; }); await tab(page, "Cooking"); await expect(page.getByText("Give it to him when he comes")).toBeVisible(); await expect(page.getByRole("button", { name: /Enter his code/ })).toHaveCount(0); });
test("KD10 Open, Busy, Closed: the server's answer counts, a failure changes nothing", async ({ context, page }) => {
  const net = await open(context, page, []); await tab(page, "Today"); const three = page.getByRole("group", { name: "The kitchen is" });
  await expect(three.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "true"); await three.getByRole("button", { name: "Busy" }).click(); await expect(page.getByText("Customers see 15 minutes more, for the next hour.")).toBeVisible();
  net.state.kitchenDown = true; await three.getByRole("button", { name: "Closed" }).click(); await expect(page.getByText("Could not change the kitchen. Try again.")).toBeVisible(); await expect(three.getByRole("button", { name: "Busy" })).toHaveAttribute("aria-pressed", "true");
  net.state.kitchenDown = false; await three.getByRole("button", { name: "Closed" }).click(); await expect(page.getByText("The kitchen is closed")).toBeVisible(); await tab(page, "New"); await expect(page.locator(".ks-state")).toHaveText("Closed");
  expect(sent(net, "kitchen_state_set_v1").map((b) => b.p_state)).toEqual(["busy", "closed", "closed"]);
});
test("KD11 another phone of the kitchen closes it: this one knows within a minute", async ({ context, page }) => { const net = await open(context, page, []); await expect(page.locator(".ks-state")).toHaveText("Open"); Object.assign(net.state.kitchens[0], { open: false }); await page.clock.runFor(61_000); await expect(page.locator(".ks-state")).toHaveText("Closed"); });
test("KD12 a dish off with one tap; when it is not saved the switch goes back", async ({ context, page }) => {
  const net = await open(context, page, []); await tab(page, "Today"); const s = page.getByRole("switch", { name: "Khichdi" }); await s.click(); await expect(s).not.toBeChecked(); await expect(page.getByText("1 of 2")).toBeVisible(); await expect(page.getByText("Sold out today. Back tomorrow.")).toBeVisible();
  await expect.poll(() => net.calls.menuWrites.length).toBe(1); expect(net.calls.menuWrites[0].body).toMatchObject({ available: false });
  await context.route("**/rest/v1/menu_items*", (r) => (r.request().method() === "PATCH" ? r.abort() : r.fallback())); await page.getByRole("switch", { name: "Veg thali" }).click(); await expect(page.getByRole("alert")).toHaveText("Could not change Veg thali. Try again."); await expect(page.getByRole("switch", { name: "Veg thali" })).toBeChecked();
});
test("KD13 the photo of the day is made small, goes up and waits for the admin; a failure can be tapped again", async ({ context, page }) => {
  const net = await open(context, page, [], (n) => { n.state.kitchenDown = true; }); await tab(page, "Today"); const pick = async () => { const c = page.waitForEvent("filechooser"); await page.getByRole("button", { name: /Photo of today's food/ }).click(); await (await c).setFiles("public/food/dal.webp"); };
  await pick(); await expect(page.getByText("It did not go. Tap to try again.")).toBeVisible(); net.state.kitchenDown = false; await pick(); await expect(page.getByText("Sent. The admin looks at it.")).toBeVisible();
  expect(sent(net, "kitchen_photo_add_v1").at(-1)).toMatchObject({ p_kitchen: "k-1", p_object: expect.stringMatching(/^k-1\/[0-9a-f-]{36}\.jpg$/) }); expect(net.calls.uploads.at(-1)).toContain("/day-photos/k-1/");
});
test("KD14 the rider's cash: exactly the orders and the sum on the sheet are taken, once", async ({ context, page }) => {
  const paid = (n: string, t: number) => O(n, "delivered", 30, [it("Khichdi")], { rider_id: "r-1", paid_by: "cash", total_paise: t, delivered_at: at(-10) }), net = await open(context, page, [paid("8a01aaaa", 12500), paid("8a02aaaa", 18500)], (n) => { n.state.cashReply = { ok: false, error: "changed", message: "The sum has changed. Look again." }; });
  await tab(page, "Today"); await page.getByRole("button", { name: /Cash from Rahul/ }).click(); const box = page.getByRole("dialog"); await expect(box).toContainText("₹310"); await box.getByRole("button", { name: "I have it" }).click(); await expect(box.getByRole("alert")).toHaveText("The sum has changed. Look again.");
  net.state.cashReply = { ok: true }; await box.getByRole("button", { name: "I have it" }).click(); await expect(box).toHaveCount(0); await expect(page.getByRole("button", { name: /Cash from/ })).toHaveCount(0);
  const b = sent(net, "kitchen_handover_v2").at(-1); expect(b.p_total_paise).toBe(31000); expect([...b.p_orders].sort()).toEqual([id("8a01aaaa"), id("8a02aaaa")]);
});
test("KD15 no stars yet; sign out asks first; feedback opens", async ({ context, page }) => {
  await open(context, page, []); await tab(page, "Today"); await page.getByRole("button", { name: /What customers said.*No stars yet/ }).click(); await expect(page.getByRole("dialog", { name: "What customers said" })).toContainText("They come after the food is delivered."); await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: /Signed in/ }).click(); await expect(page.getByRole("dialog", { name: "Sign out of this phone?" })).toContainText("New orders will not ring on this phone any more."); await page.getByRole("button", { name: "Stay signed in" }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: /Send feedback/ }).click(); await expect(page.getByRole("dialog")).toBeVisible();
});
test("KD16 without internet the answers sleep, and wake with it", async ({ context, page }) => { await open(context, page, [ONE]); await context.setOffline(true); await expect(page.getByRole("button", { name: "Accept 7c42" })).toBeDisabled(); await expect(page.getByRole("button", { name: "Decline 7c42" })).toBeDisabled(); await context.setOffline(false); await expect(page.getByRole("button", { name: "Accept 7c42" })).toBeEnabled(); });
test("KD17 the kitchen could not be read: Try again reads it", async ({ context, page }) => { const net = await open(context, page, [], (n) => { n.state.kitchensDown = true; }); await tab(page, "Today"); await expect(page.getByText("Could not load")).toBeVisible(); net.state.kitchensDown = false; await page.getByRole("button", { name: "Try again" }).click(); await tab(page, "Today"); await expect(page.getByText("The kitchen is open")).toBeVisible(); });
test("KD18 an order the customer cancels while it cooks is stamped for a minute, then gone", async ({ context, page }) => {
  const a = O("7c3b5a10", "preparing", 9, [it("Khichdi")]), net = await open(context, page, [a]); await tab(page, "Cooking"); await expect(slip(page, "7c3b")).toBeVisible();
  net.state.orders = [{ ...a, status: "cancelled", cancelled_by: "customer", updated_at: at(0.5) }] as never; await page.clock.runFor(31_000); await expect(page.getByText("The customer cancelled. Stop cooking.")).toBeVisible(); await page.clock.runFor(75_000); await expect(page.getByText("The customer cancelled. Stop cooking.")).toHaveCount(0);
});

// The bell of the kitchen (CR-0105): one question for alerts, a ring that goes on until nothing waits.
const phone = (perm: "default" | "granted" | "denied") => (c: BrowserContext) => c.addInitScript((p) => {
  const w = window as unknown as { __perm: string; __asked: number; __buzz: number }; w.__perm = p; w.__asked = 0; w.__buzz = 0;
  Object.defineProperty(Notification, "permission", { get: () => w.__perm, configurable: true }); Notification.requestPermission = async () => { w.__asked++; w.__perm = "granted"; return "granted"; };
  Object.defineProperty(navigator.serviceWorker, "ready", { configurable: true, get: () => Promise.resolve({ pushManager: { subscribe: async () => ({ toJSON: () => ({ endpoint: "https://push.test/1", keys: { p256dh: "k", auth: "a" } }) }) } }) });
  navigator.vibrate = () => { w.__buzz++; return true; };
}, perm);
const saved = (net: Awaited<ReturnType<typeof setup>>) => sent(net, "device_save_v1").length, count = (page: Page, k: "__asked" | "__buzz") => page.evaluate((k) => (window as unknown as Record<string, number>)[k], k);
async function bell(context: BrowserContext, page: Page, perm: "default" | "granted" | "denied", orders: object[]) { await phone(perm)(context); const net = await setup(context, page, orders as never); net.state.kitchen = "k-1"; net.state.anonymous = false; await page.goto("/kitchen/"); await expect(page.locator(".ui-tabs")).toBeVisible(); return net; }
test("KD19 a phone that never answered: one card, one question, then it is saved and the card goes", async ({ context, page }) => {
  const net = await bell(context, page, "default", []); await expect(page.getByText("This phone will not ring")).toBeVisible(); expect(saved(net)).toBe(0);
  await page.getByRole("button", { name: "Turn on alerts" }).click(); await expect(page.getByText("This phone will not ring")).toHaveCount(0); await expect.poll(() => saved(net)).toBe(1); expect(await count(page, "__asked")).toBe(1);
});
test("KD20 a phone that said no is told where to allow it, with no button that cannot help", async ({ context, page }) => { await bell(context, page, "denied", []); await expect(page.getByText("Alerts are blocked. Allow them for GoServe in the phone's settings.")).toBeVisible(); await expect(page.getByRole("button", { name: "Turn on alerts" })).toHaveCount(0); });
test("KD21 a phone that said yes is saved again without a question", async ({ context, page }) => { const net = await bell(context, page, "granted", []); await expect.poll(() => saved(net)).toBe(1); expect(await count(page, "__asked")).toBe(0); await expect(page.getByText("This phone will not ring")).toHaveCount(0); });
test("KD22 the ring goes on while an order waits, and stops when it is answered", async ({ context, page }) => {
  await bell(context, page, "granted", [order("placed")]); await expect.poll(() => count(page, "__buzz"), { timeout: 9_000 }).toBeGreaterThanOrEqual(2); await page.getByRole("button", { name: /^Accept / }).click(); await expect(page.getByRole("button", { name: /^Accept / })).toHaveCount(0);
  const then = await count(page, "__buzz"); await page.waitForTimeout(4_500); expect(await count(page, "__buzz")).toBe(then);
});
test("KD23 the whole kitchen's orders are read, not one session's", async ({ context, page }) => { const net = await open(context, page, [{ ...ONE, session_id: "7e57ab1e-0000-4000-8000-0000000000c3" }]); await expect(slip(page, "7c42")).toBeVisible(); expect(net.calls.orderReads.some((u) => u.includes("kitchen_id=eq.k-1"))).toBe(true); expect(net.calls.orderReads.some((u) => u.includes("session_id=eq."))).toBe(false); });
test("KD24 two taps on one answer: the second, already done, is no error", async ({ context, page }) => { const net = await open(context, page, [ONE]); net.state.reply = { status: 409, body: { ok: false, error: "already_done", message: "Already done." } }; await page.getByRole("button", { name: "Accept 7c42" }).click(); await expect.poll(() => net.calls.status.length).toBe(1); await expect(page.getByRole("alert")).toHaveCount(0); });
test("KD25 GoServe cancels an order that waits: New says it for a minute; one long gone is not shown", async ({ context, page }) => {
  const old = { ...O("7c300000", "cancelled", 40, [it("Poha")]), cancelled_by: "admin", updated_at: at(-30) }, net = await open(context, page, [ONE, old]); await expect(slip(page, "7c42")).toBeVisible(); await expect(page.getByText("Poha")).toHaveCount(0);
  net.state.orders = [{ ...ONE, status: "cancelled", cancelled_by: "admin", cancel_reason: "<b>x</b>", updated_at: at(0.5) }, old] as never; await page.clock.runFor(31_000); await expect(page.getByText("GoServe cancelled. Stop cooking.")).toBeVisible(); await page.clock.runFor(75_000); await expect(page.getByText("GoServe cancelled. Stop cooking.")).toHaveCount(0);
});
test("KD26 a long note wraps and is read as written; one of spaces is no note", async ({ context, page }) => {
  const words = `<b>No onion</b> ${"please, thank you ".repeat(10)}`.slice(0, 200).trim(); await open(context, page, [{ ...TWO, instructions: words }, { ...ONE, instructions: "   " }]); await page.setViewportSize({ width: 360, height: 640 });
  const n = slip(page, "7c41").locator(".ks-note"); await expect(n).toHaveText(words); const b = (await n.boundingBox())!; expect(b.x + b.width).toBeLessThanOrEqual(341); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360); await expect(slip(page, "7c42").locator(".ks-note")).toHaveCount(0);
});
test("KD27 too many wrong codes, and codes switched off meanwhile", async ({ context, page }) => {
  let answer: object = { ok: false, error: "code_locked" }; await open(context, page, [READY]); await context.route("**/rest/v1/rpc/kitchen_handover_v1*", (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: JSON.stringify(answer) })));
  await tab(page, "Cooking"); const enter = page.getByRole("button", { name: "Enter his code 7c3d" }), box = page.getByRole("dialog"); await enter.click(); await page.keyboard.type("111111"); await expect(box.getByRole("alert")).toHaveText("Too many wrong codes. Ask your admin to hand this order over."); await expect(box.getByRole("textbox").first()).toBeDisabled(); await box.getByRole("button", { name: "Close" }).click();
  answer = { ok: false, error: "switch_off" }; await enter.click(); await page.keyboard.type("111111"); await expect(box.getByRole("alert")).toHaveText("The code is switched off now. He taps Picked up on his phone.");
});
for (const theme of ["day", "night"] as const) test(`KD28 every part can be read and named, ${theme}`, async ({ context, page }) => {
  await context.addInitScript((v) => localStorage.setItem("gs-theme", v), theme); await open(context, page, [TWO, READY, O("7c3e02cc", "preparing", 9, [it("Khichdi")], { ready_by: at(-3), instructions: "Extra papad" })], (n) => { n.state.kitchenSaid = { orders: 3, food: 4.2, better: [{ reason: "cold", n: 2, dish: null, dish_n: null }], loved: [{ reason: "taste", n: 1 }], words: [{ stars: 2, words: "Cold.", dish: "Khichdi", reason: "cold", at: at(-60) }] }; });
  const scan = async () => { await page.clock.runFor(500); expect(await axeScan(page, ["wcag2a", "wcag2aa"])).toEqual([]); };
  await scan(); await page.getByRole("button", { name: "Decline 7c41" }).click(); await page.getByRole("button", { name: "A dish is sold out" }).click(); await page.getByRole("button", { name: "Veg thali" }).click(); await scan(); await page.keyboard.press("Escape");
  await tab(page, "Cooking"); await scan(); await page.getByRole("button", { name: "Enter his code 7c3d" }).click(); await scan(); await page.keyboard.press("Escape"); await tab(page, "Today"); await scan(); await page.getByRole("button", { name: /What customers said/ }).click(); await scan();
});

// CR-0147, the photo of the packed food: asleep unless the server says so, and never before Ready.
const PACK = O("7c3e02cc", "preparing", 11, [it("Veg thali")]), readyReply = { status: 200, body: { ok: true, order: { ...PACK, status: "ready", updated_at: at(1) } } }, packSheet = (page: Page) => page.getByRole("dialog", { name: "Photo of the packed food" });
const pack = async (context: BrowserContext, page: Page, on: boolean) => { const net = await open(context, page, [PACK], (n) => { n.state.answers.kitchen_pack_on_v1 = on; n.state.answers.pack_say_v1 = { ok: true }; n.state.reply = readyReply; }); await tab(page, "Cooking"); await page.getByRole("button", { name: "Ready 7c3e" }).click(); await expect.poll(() => net.calls.status.length).toBe(1); return net; };
test("KD-P1 asleep: Ready asks for no photo", async ({ context, page }) => { const net = await pack(context, page, false); await page.waitForTimeout(500); await expect(packSheet(page)).toHaveCount(0); expect(sent(net, "pack_say_v1")).toEqual([]); });
test("KD-P2 awake: Ready is saved first; a photo that does not go says so and Skip still works; the one that goes is kept under its order", async ({ context, page }) => {
  const net = await pack(context, page, true); await expect(packSheet(page)).toBeVisible();
  net.state.answers.pack_say_v1 = "down"; const take = () => page.getByLabel("Photo of the packed food", { exact: true }).last().setInputFiles("public/food/tray.webp");
  await take(); await expect(packSheet(page).getByRole("alert")).toHaveText("The photo did not go. Take it again, or skip."); net.state.answers.pack_say_v1 = { ok: true };
  await take(); await expect(packSheet(page)).toHaveCount(0); expect(net.calls.uploads.filter((u: string) => /\/object\/pack\/pack\/k-1\/2026-\d\d-\d\d\/7c3e02cc-/.test(u)).length).toBe(2); expect(sent(net, "pack_say_v1").at(-1)).toMatchObject({ p_order: PACK.id, p_path: expect.stringMatching(/^pack\/k-1\//) });
});
test("KD-P3 Skip leaves a line without a photo", async ({ context, page }) => { const net = await pack(context, page, true); await packSheet(page).getByRole("button", { name: "Skip" }).click(); await expect(packSheet(page)).toHaveCount(0); await expect.poll(() => sent(net, "pack_say_v1")).toEqual([{ p_order: PACK.id, p_path: null, p_width: null, p_bytes: null }]); });

// CR-0191: what the kitchen types in for tomorrow's shopping. The server here keeps what it is told, like the real one.
const store = (net: Awaited<ReturnType<typeof setup>>) => {
  type B = Record<string, never> & { p_item: string; p_unit: string; p_pack: number; p_shop: string; p_rows: object[]; p_amount: number; p_paid_paise: number };
  const s = { items: [] as { item: string; unit: string; pack: number; vendor: string }[], shops: [] as string[], counts: [] as object[], buys: [] as object[] }, now = () => NINE.toISOString(), A = net.state.answers as Record<string, unknown>;
  A.kitchen_buy_v1 = () => ({ now: at(1), day: "2026-10-28", orders: {}, dishes: {}, special: [], recipes: [], sold: [], ...s });
  A.kitchen_item_save_v1 = (b: B) => { const x = { item: b.p_item, unit: b.p_unit, pack: b.p_pack, vendor: b.p_shop }, i = s.items.findIndex((t) => t.item === b.p_item); if (i < 0) s.items.push(x); else s.items[i] = x; if (!s.shops.includes(b.p_shop)) s.shops.push(b.p_shop); return { ok: true }; };
  A.kitchen_item_remove_v1 = (b: B) => { s.items = s.items.filter((t) => t.item !== b.p_item); return { ok: true }; };
  A.kitchen_count_save_v1 = (b: B) => { s.counts = b.p_rows.map((r) => ({ kitchenId: "k-1", countedAt: now(), ...r })); return { ok: true }; };
  A.kitchen_bought_v1 = (b: B) => { s.buys.push({ kitchenId: "k-1", vendor: b.p_shop, item: b.p_item, amount: b.p_amount, unit: b.p_unit, paidPaise: b.p_paid_paise, boughtAt: at(0.5) }); return { ok: true }; };
  return s;
};
const shopRow = (page: Page) => page.getByRole("button", { name: /^Tomorrow's shopping/ }), dlg = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });
test("KD-S1 from the first thing to the one that is bought: each step leads to the next, and Back closes one thing at a time", async ({ context, page }) => {
  const net = await open(context, page, [], store); await tab(page, "Today"); await expect(shopRow(page)).toContainText("Write down what you buy, once"); await shopRow(page).click();
  await expect(page.getByText("Nothing here yet")).toBeVisible(); await page.getByRole("button", { name: "Add the first one" }).click();
  const add = dlg(page, "Add one"); await add.getByRole("button", { name: "Save" }).click(); await expect(add.getByRole("alert")).toHaveText("Write what it is.");
  await add.getByLabel("What is it?").fill("Rice"); await add.getByRole("button", { name: "Save" }).click(); await expect(add.getByRole("alert")).toHaveText("Write the name of the shop.");
  await add.getByLabel("Shop").fill("Sharma Kirana"); await add.getByLabel("One pack is").fill("5"); await add.getByRole("button", { name: "Save" }).click(); await expect(add).toHaveCount(0);
  await expect(page.getByText("1 thing from 1 shop")).toBeVisible(); await expect(page.getByText("In packs of 5 kg")).toBeVisible();
  await page.getByRole("button", { name: "Add one" }).click(); await add.getByLabel("What is it?").fill(" rice "); await add.getByRole("button", { name: "Save" }).click(); await expect(add.getByRole("alert")).toHaveText("Rice is on the list already.");
  await add.getByLabel("What is it?").fill("Eggs"); await add.getByRole("button", { name: "pc", exact: true }).click(); await add.getByLabel("One pack is").fill("30"); await add.getByLabel("Shop", { exact: true }).selectOption({ label: "A new shop" }); await add.getByLabel("Its name").fill("Egg Corner"); await add.getByRole("button", { name: "Save" }).click(); await expect(add).toHaveCount(0);
  await page.getByRole("button", { name: "Count the store", exact: true }).click(); const count = dlg(page, "Count the store"); await count.getByLabel("Eggs, in pc").fill("1.5"); await count.getByRole("button", { name: "Save" }).click(); await expect(count.getByRole("alert")).toHaveText("Look at Eggs again.");
  await count.getByLabel("Eggs, in pc").fill("12"); await count.getByRole("button", { name: "Save" }).click(); await expect(count).toHaveCount(0); expect(sent(net, "kitchen_count_save_v1")).toEqual([{ p_kitchen: "k-1", p_rows: [{ item: "Rice", amount: 0, unit: "kg" }, { item: "Eggs", amount: 12, unit: "pc" }] }]);
  await page.goBack(); await expect(dlg(page, "What you buy")).toHaveCount(0); const list = dlg(page, "Tomorrow's shopping"); await expect(list.getByText("You decide how much")).toBeVisible(); await expect(list.getByText("12 pc in the store")).toBeVisible();
  await list.getByRole("button", { name: /^Rice/ }).click(); const buy = dlg(page, "Did you buy rice?"); await buy.getByRole("button", { name: "Bought" }).click(); await expect(buy.getByRole("alert")).toHaveText("How much did you buy?");
  await buy.getByLabel("Bought").fill("10"); await buy.getByLabel("Paid").fill("650"); await buy.getByRole("button", { name: "Bought" }).click(); await expect(buy).toHaveCount(0); await expect(list.getByText("Bought, ₹650")).toBeVisible();
  expect(sent(net, "kitchen_bought_v1")).toEqual([{ p_kitchen: "k-1", p_item: "Rice", p_amount: 10, p_unit: "kg", p_paid_paise: 65000, p_shop: "Sharma Kirana" }]);
  await page.goBack(); await expect(list).toHaveCount(0); await expect(shopRow(page)).toBeVisible();
});
test("KD-S2 what does not go through is not lost: the sheet stays with its words", async ({ context, page }) => {
  let s!: ReturnType<typeof store>; const net = await open(context, page, [], (n) => { s = store(n); s.items.push({ item: "Rice", unit: "kg", pack: 1, vendor: "A" }); s.shops.push("A"); }), good = net.state.answers.kitchen_item_save_v1;
  await tab(page, "Today"); await expect(shopRow(page)).toContainText("Count the store first"); await shopRow(page).click(); await page.getByRole("button", { name: /^What you buy/ }).click(); await page.getByRole("button", { name: /^Rice In packs/ }).click();
  const sheet = dlg(page, "Rice"); net.state.answers.kitchen_item_save_v1 = "down"; await sheet.getByLabel("One pack is").fill("25"); await sheet.getByRole("button", { name: "Save" }).click(); await expect(sheet.getByRole("alert")).toHaveText("Could not save. Try again."); await expect(sheet.getByLabel("One pack is")).toHaveValue("25");
  net.state.answers.kitchen_item_save_v1 = good; await sheet.getByRole("button", { name: "Save" }).click(); await expect(page.getByText("In packs of 25 kg")).toBeVisible();
  await page.getByRole("button", { name: /^Rice In packs/ }).click(); await sheet.getByRole("button", { name: "Remove" }).click(); await expect(page.getByText("Nothing here yet")).toBeVisible(); expect(s.items).toEqual([]);
  await page.getByRole("button", { name: "Back", exact: true }).click(); await expect(dlg(page, "What you buy")).toHaveCount(0); await expect(shopRow(page)).toContainText("Write down what you buy, once");
});
test("KD-S3 without the server's answer the row is not there; the pages pass the reading check", async ({ context, page }) => {
  const net = await open(context, page, []); await tab(page, "Today"); await expect(page.getByText("Photo of today's food")).toBeVisible(); await expect(shopRow(page)).toHaveCount(0);
  const s = store(net); s.items.push({ item: "Rice", unit: "kg", pack: 1, vendor: "A" }); s.shops.push("A"); await page.reload(); await tab(page, "Today"); await shopRow(page).click(); expect(await axeScan(page)).toEqual([]);
  await page.getByRole("button", { name: /^What you buy/ }).click(); await page.getByRole("button", { name: "Add one" }).click(); await page.waitForTimeout(500); expect(await axeScan(page)).toEqual([]);
});
