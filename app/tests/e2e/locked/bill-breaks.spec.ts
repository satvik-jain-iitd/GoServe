// The bill when things go wrong or in another order: sold out (CR-0101), paying now (CR-0076), the folded note (CR-0055), a kitchen that closes (CR-0149). How it looks is in bill.spec.ts.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { menu12 } from "./menu12";

type Net = Awaited<ReturnType<typeof menu12>>;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
const ALL = { ok: true, door: ["cash", "upi_door"], online: ["upi", "card"] };
const total = (page: Page) => page.getByTestId("bill-total");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
async function open(context: BrowserContext, page: Page, dishes: Record<string, number> = { "Rajma chawal": 1 }, ways: object = ALL) {
  await page.setViewportSize({ width: 412, height: 915 });
  const net = await menu12(context, page); net.state.payWays = ways as never;
  net.state.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" } as never;
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0);
  for (const [d, n] of Object.entries(dishes)) for (let i = 0; i < n; i++) await button(page, `${i ? "More" : "Add"} ${d}`).first().click();
  await button(page, /View bill/).click(); await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible(); await expect(button(page, "Place order ›")).toBeEnabled();
  return net;
}
const stock = (net: Net, on: boolean, ...ids: string[]) => { net.state.menu = (net.state.menu as { id: string }[]).map((d) => (ids.includes(d.id) ? { ...d, available: on } : d)); for (const d of net.state.menu as { id: string }[]) if (ids.includes(d.id)) net.push("UPDATE", d, "menu_items"); };
const sold = (page: Page, name: string) => expect(page.getByRole("heading", { name: `${name} is sold out` })).toBeVisible({ timeout: 10_000 });
const three = { "Veg thali": 1, "Rajma chawal": 2, "Kadhi chawal": 1 };
const sent = (net: Net) => net.calls.place.at(-1)!.body;
// The payment calls of our server; asked for after open(), whose own pretended server would answer first. checks: what "is the money there?" answers, one after the other.
async function money(context: BrowserContext, o: { create?: object; checks?: boolean[] } = {}) {
  const calls: string[] = [], checks = [...(o.checks ?? [])];
  await context.route("https://test.supabase.co/functions/v1/payments/**", (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const what = r.request().url().split("/").pop()!; calls.push(what);
    return r.fulfill({ status: 200, headers: CORS, body: JSON.stringify(what === "create" ? o.create ?? { ok: true, provider: "fake", provider_order_id: "o1", amount_paise: 11000, currency: "INR" } : { ok: true, paid: checks.shift() ?? false }) });
  });
  return calls;
}

test("two dishes are sold out: two taps, no wait between them, and the order carries both answers", async ({ context, page }) => {
  const net = await open(context, page, three);
  stock(net, false, "d1", "d3"); await sold(page, "Rajma chawal"); await expect(total(page)).toContainText("₹125");
  let hold = true; const held: (() => void)[] = [];   // from here the server does not answer: the bill goes on by itself
  await context.route("https://test.supabase.co/functions/v1/quote", async (r) => { if (hold && r.request().method() === "POST") await new Promise<void>((go) => held.push(go)); await r.fallback(); });
  await button(page, /^Swap it in: Chhole chawal\. To pay ₹323/).click(); await sold(page, "Kadhi chawal"); await expect(total(page)).toContainText("₹323");
  await button(page, /^Take it out: Kadhi chawal\. To pay ₹323/).click(); await expect(button(page, "Place order ›")).toBeEnabled();
  hold = false; held.forEach((go) => go()); await page.waitForTimeout(600); await expect(total(page)).toContainText("₹323"); await expect(total(page)).toContainText("₹445");
  await button(page, "Place order ›").click(); await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  expect(sent(net)).toMatchObject({ expected_to_pay_paise: 32300, lines: [{ menu_item_id: "d0", qty: 1 }, { menu_item_id: "d1", qty: 2, swap: true }, { menu_item_id: "d3", qty: 1, out: true }] });
});
test("Back leaves the bill; coming back asks from where it stopped, and Change asks again", async ({ context, page }) => {
  const net = await open(context, page, three);
  stock(net, false, "d1", "d3"); await sold(page, "Rajma chawal"); await button(page, /^Take it out/).click(); await sold(page, "Kadhi chawal");
  await page.goBack(); await expect(button(page, /View bill/)).toBeVisible(); await expect(page.getByText("1 item · ₹125")).toBeVisible();
  await button(page, /View bill/).click(); await sold(page, "Kadhi chawal"); await expect(page.getByText("2 of 2")).toBeVisible();
  await button(page, /^Take it out/).click(); await button(page, "Change Rajma chawal").click(); await sold(page, "Rajma chawal"); await expect(page.getByText("1 of 2")).toBeVisible();
});
test("nothing on the menu is like it: Pick another takes it out and opens the menu; the new dish joins the bill", async ({ context, page }) => {
  const net = await open(context, page, { "Rajma chawal": 1, "Kadhi chawal": 1 });
  net.state.menu = (net.state.menu as { id: string }[]).map((d) => ({ ...d, veg: d.id === "d3" })); stock(net, false, "d3"); await sold(page, "Kadhi chawal"); await expect(page.getByText("You choose")).toBeVisible();
  await button(page, "Pick another dish from the menu").click(); await button(page, "Add Poha").click(); await button(page, /View bill/).click();
  await expect(button(page, "Place order ›")).toBeEnabled(); await expect(total(page)).toContainText("₹170"); await expect(button(page, "Change Kadhi chawal")).toBeVisible();
});
test("the only dish is taken out: nothing to order, and the button leads to the menu", async ({ context, page }) => {
  const net = await open(context, page); stock(net, false, "d1"); await sold(page, "Rajma chawal"); await button(page, /^Take it out: Rajma chawal\. To pay ₹0/).click();
  await expect(total(page)).toContainText("₹0"); await button(page, "See the menu ›").click(); await expect(page.getByRole("searchbox", { name: "Search dishes" })).toBeVisible(); await expect(button(page, /View bill/)).toHaveCount(0);
});
test("a dish that was taken out and is back on the menu stays out until Change", async ({ context, page }) => {
  const net = await open(context, page, { "Veg thali": 1, "Rajma chawal": 1 });
  stock(net, false, "d1"); await sold(page, "Rajma chawal"); await button(page, /^Take it out/).click(); await expect(button(page, "Place order ›")).toBeEnabled();
  stock(net, true, "d1"); await page.waitForTimeout(2500); await expect(total(page)).toContainText("₹125");
  await button(page, "Change Rajma chawal").click(); await expect(total(page)).toContainText("₹235"); await expect(page.locator(".ui-ask-panel")).toHaveCount(0);
});
test("the server finds the dish sold out when the order is sent: the bill asks, no second line says it", async ({ context, page }) => {
  const net = await open(context, page, { "Veg thali": 1, "Rajma chawal": 1 });
  net.state.reply = { status: 422, body: { ok: false, error: "sold_out", message: "Rajma chawal is sold out." } } as never;
  net.state.menu = (net.state.menu as { id: string }[]).map((d) => (d.id === "d1" ? { ...d, available: false } : d));
  await button(page, "Place order ›").click(); await sold(page, "Rajma chawal"); await expect(page.locator(".ui-foot-line")).toHaveCount(0);
});
test("the server refuses a dish and the bill has nothing to ask about it: the tap still gets an answer", async ({ context, page }) => {
  const net = await open(context, page, { "Veg thali": 1, "Rajma chawal": 1 });
  net.state.reply = { status: 422, body: { ok: false, error: "sold_out", message: "Rajma chawal is sold out." } } as never;
  await button(page, "Place order ›").click(); await expect(page.getByRole("alert")).toHaveText("Something in the bill did not go through. Check it and try again."); await expect(button(page, "Place order ›")).toBeEnabled();
});

test("PhonePe is chosen: one tap places the order and starts the payment; the next bill remembers it", async ({ context, page }) => {
  const net = await open(context, page), calls = await money(context);
  await button(page, /^Pay using Cash at the door/).click(); await page.getByRole("radio", { name: "PhonePe" }).click(); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(button(page, /^Pay using PhonePe/)).toBeVisible();
  await button(page, "Place order ›").click(); await expect(button(page, "Open the app")).toBeVisible({ timeout: 10_000 });
  expect([sent(net).method, calls]).toEqual(["online", ["create"]]);
  expect(await page.evaluate(() => localStorage.getItem("gs_pay_last"))).toBe("phonepe");
});
test("back from the app: our server is asked at once whether the money is there", async ({ context, page }) => {
  await open(context, page); const calls = await money(context, { checks: [false, true] });
  await button(page, /^Pay using/).click(); await page.getByRole("radio", { name: "Any other UPI app" }).click(); await button(page, "Place order ›").click(); await expect(button(page, "Open the app")).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await expect.poll(() => calls.filter((c) => c === "check").length, { timeout: 10_000 }).toBe(2);
  await page.waitForTimeout(5000); expect(calls.filter((c) => c === "check")).toHaveLength(2);   // paid: nobody asks on
});
test("cash is sent as cash, and no payment is started", async ({ context, page }) => {
  const net = await open(context, page), calls = await money(context); await button(page, "Place order ›").click(); await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible(); await page.waitForTimeout(500);
  expect([sent(net).method, calls]).toEqual(["cod", []]);
});
test("the way was closed in the meantime: the bill says so, takes another way, and nothing was ordered", async ({ context, page }) => {
  await context.addInitScript(() => localStorage.setItem("gs_pay_last", "paytm")); const net = await open(context, page); await expect(button(page, /^Pay using Paytm/)).toBeVisible();
  net.state.reply = { status: 422, body: { ok: false, error: "way_closed", message: "x" } } as never; net.state.payWays = { ...ALL, online: [] } as never;
  await button(page, "Place order ›").click(); await expect(page.getByRole("alert")).toHaveText("Paying online is off right now. Choose another way to pay."); await expect(button(page, /^Pay using Cash at the door/)).toBeVisible();
});
test("the ways could never be read: no way is named, and the order still goes", async ({ context, page }) => {
  const net = await menu12(context, page); net.state.doorFail = true; net.state.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" } as never;
  await page.goto("/customer/"); await button(page, "Add Rajma chawal").click(); await button(page, /View bill/).click();
  await expect(button(page, /^Pay using At the door ₹110$/)).toBeDisabled(); await button(page, "Place order ›").click(); await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible(); expect(sent(net).method).toBe("cod");
});
test("the sheet closes with Back, Escape and a tap outside, and the choice stays", async ({ context, page }) => {
  await open(context, page); const line = button(page, /^Pay using Cash at the door/), sheet = page.getByRole("dialog", { name: "Pay using" });
  await line.click(); await expect(page.getByRole("radio", { name: "Cash" })).toBeFocused(); await page.keyboard.press("Escape"); await expect(sheet).toHaveCount(0);
  await line.click(); await page.goBack(); await expect(sheet).toHaveCount(0); await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  await line.click(); await page.mouse.click(200, 60); await expect(sheet).toHaveCount(0); await expect(line).toBeVisible();
});

test("the note opens with the cursor in it, folds back when it is left empty, and stays with words in it", async ({ context, page }) => {
  await open(context, page); const row = button(page, "Add a note for the kitchen"), note = page.getByLabel("Note for the kitchen (optional)");
  await expect(row).toHaveAttribute("aria-expanded", "false"); await row.click(); await expect(note).toBeFocused(); await page.getByRole("heading", { name: "Your bill" }).click(); await expect(row).toBeVisible();
  await row.click(); await note.fill("Less spicy"); await page.getByRole("heading", { name: "Your bill" }).click(); await expect(note).toHaveValue("Less spicy");
});
test("the kitchen closes and opens again: the bill is kept all the way", async ({ context, page }) => {
  const net = await open(context, page), k = net.state.kitchens[0] as object;
  Object.assign(k, { open: false }); net.push("UPDATE", k, "kitchens"); await expect(page.getByText("The kitchen closed just now. Check back later.")).toBeVisible({ timeout: 10_000 }); await expect(button(page, "Place order ›")).toBeDisabled();
  await button(page, "Back to menu").click(); await expect(page.getByText("The kitchen is closed")).toBeVisible(); await expect(page.getByText(/cleared/)).toHaveCount(0);
  Object.assign(k, { open: true }); net.push("UPDATE", k, "kitchens"); await expect(button(page, /View bill/)).toBeVisible({ timeout: 10_000 }); await button(page, /View bill/).click(); await expect(button(page, "Place order ›")).toBeEnabled();
});
test("an order that is being sent: a second tap does nothing, and nothing on the bill moves", async ({ context, page }) => {
  const net = await menu12(context, page); await page.goto("/customer/"); await button(page, "Add Rajma chawal").click(); await button(page, /View bill/).click(); await page.getByPlaceholder("10 digit number").fill("9876543210");
  let go = () => undefined as void; const held = new Promise<void>((r) => { go = r; }); let n = 0;
  await context.route("https://test.supabase.co/functions/v1/orders", async (r) => { if (r.request().method() === "POST") { n++; await held; } await r.fallback(); });
  const at = (await page.getByText("Serving at").boundingBox())!.y; await button(page, "Place order ›").click(); await button(page, "Place order ›").click({ force: true }); await button(page, /^Pay using/).click({ force: true }); await page.waitForTimeout(400);
  expect((await page.getByText("Serving at").boundingBox())!.y).toBe(at); await expect(page.getByRole("dialog")).toHaveCount(0); go(); await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible(); expect([n, net.calls.place.length]).toEqual([1, 1]);
});
