// #2077 (owner, 2 Jan 2027): Back from an unpaid online order cancels it and puts the dishes back in the cart.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { order, setup } from "./helpers";
import { menu12 } from "./locked/menu12";
import { NINE } from "./screensSteps";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
const ITEMS = [{ menu_item_id: "d0", name: "Veg thali", qty: 1, price_paise: 12500 }, { menu_item_id: "d1", name: "Rajma chawal", qty: 2, price_paise: 11000 }];
const row = (more: object = {}) => ({ ...order("placed", new Date(NINE.getTime() - 60_000).toISOString(), new Date(NINE.getTime() - 120_000).toISOString()), id: "7c41e9a2-1111-4222-8333-444444444444", items: ITEMS, total_paise: 34500, payment_method: "online", paid_at: null, ...more });

async function open(context: BrowserContext, page: Page, o: object, check: "unpaid" | "paid" | "down" = "unpaid", soldOut = "") {
  await page.clock.install({ time: NINE });
  const cancels: string[] = [];
  const net = await menu12(context, page, {}, [o]);
  net.state.menu = (net.state.menu as { id: string }[]).map((d) => (d.id === soldOut ? { ...d, available: false } : d)) as never;
  await context.route("https://test.supabase.co/functions/v1/payments/**", (r) => (check === "down" ? r.abort() : r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({ ok: true, paid: check === "paid" }) })));
  await context.route("**/rest/v1/rpc/cancel_order*", (r) => { if (r.request().method() !== "POST") return r.fulfill({ status: 200, headers: CORS }); cancels.push(r.request().postData() ?? ""); return check === "down" ? r.abort() : r.fulfill({ status: 200, headers: CORS, body: JSON.stringify({ order: { ...o, status: "cancelled", cancelled_by: "customer", updated_at: NINE.toISOString() } }) }); });
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0); await expect(page.locator(".ui-slip")).toBeVisible(); await page.waitForTimeout(1200);
  return cancels;
}
const back = (page: Page) => page.getByRole("button", { name: /^Back/ }).first().click();
const cart = (page: Page) => page.getByRole("button", { name: /View bill/ });

test("Back on an unpaid order cancels it and brings the dishes back to the cart", async ({ context, page }) => {
  const cancels = await open(context, page, row()); await back(page);
  await expect(cart(page)).toBeVisible(); await expect.poll(() => cancels.length).toBe(1);
  await expect(page.getByText("Order placed")).toHaveCount(0);
});
test("the phone's own Back does the same", async ({ context, page }) => {
  const cancels = await open(context, page, row()); await page.goBack();
  await expect(cart(page)).toBeVisible(); await expect.poll(() => cancels.length).toBe(1);
});
test("money that already came keeps the order", async ({ context, page }) => {
  const cancels = await open(context, page, row(), "paid"); await back(page);
  await expect(page.locator(".ui-slip")).toBeVisible(); await expect(cart(page)).toHaveCount(0); expect(cancels).toEqual([]);
});
test("bad network: the menu and the cart still come, and nothing says placed", async ({ context, page }) => {
  await open(context, page, row(), "down"); await back(page);
  await expect(cart(page)).toBeVisible(); await expect(page.getByText("Order placed")).toHaveCount(0);
});
test("while the payment is being checked, Back keeps the order and the bar says so", async ({ context, page }) => {
  await context.addInitScript(([k, t]) => localStorage.setItem(k, t), ["gs-checking:7c41e9a2-1111-4222-8333-444444444444", String(NINE.getTime())]);
  const cancels = await open(context, page, row()); await back(page);
  await expect(page.getByText("Checking your payment")).toBeVisible(); await expect(cart(page)).toHaveCount(0); expect(cancels).toEqual([]);
});
test("a cash order is not touched by Back", async ({ context, page }) => {
  const cancels = await open(context, page, row({ payment_method: "cod" })); await back(page);
  await expect(page.getByText("Order placed")).toBeVisible(); await expect(cart(page)).toHaveCount(0); expect(cancels).toEqual([]);
});
test("a dish that sold out meanwhile stays in the cart for the bill to ask about", async ({ context, page }) => {
  await open(context, page, row(), "unpaid", "d1");
  await back(page); await cart(page).click(); await expect(page.getByText("Rajma chawal").first()).toBeVisible();
});
