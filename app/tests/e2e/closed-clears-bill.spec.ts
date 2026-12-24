// Story #1162 (owner, 9 Nov, QA screen 19): the kitchen closes while a customer has items but has NOT placed the order. The app goes to the closed menu at once, the bill is cleared, and a status line
// says so. A placed order is never moved. The closed copy no longer says "Your bill is kept".
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

const DISHES = [
  { id: "d1", name: "Butter Chicken", price_paise: 32000, image_url: null, image_credit: null, veg: false, available: true },
  { id: "d2", name: "Dal Makhani", price_paise: 22000, image_url: null, image_credit: null, veg: true, available: true },
];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const quote = { ok: true, kitchen_id: "k-1", lines: [], item_total_paise: 25000, fees: { delivery_paise: 4000, packaging_paise: 0, total_paise: 4000 }, discount_paise: 0, coupon: null, tax_paise: 0, tax_mode: "inclusive", to_pay_paise: 29000, saved_paise: 0, offers: [] };
const placed = { ok: true, created: true, order: { id: "0f0f0f0f-1111-4222-8333-444444444444", kitchen_id: "k-1", status: "placed", total_paise: 29000, address: "x", items: [], bill: {}, created_at: "2026-11-06T10:00:00Z" } };
const add = (page: Page, name: string) => page.getByRole("button", { name: `Add ${name}` });
const close = (net: Awaited<ReturnType<typeof setup>>) => { Object.assign(net.state.kitchens[0], { open: false, opens_at: "18:00:00", closes_at: "22:00:00" }); net.push("UPDATE", net.state.kitchens[0], "kitchens"); };

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date("2026-10-24T06:30:00Z")); });   // 12:00 India: outside 18:00 to 22:00, so "closed" means closed by the hours, whatever the time of day the test runs

test("S5 a placed order is never moved: the tracker stays when the kitchen closes", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = DISHES;
  await context.route("https://test.supabase.co/functions/v1/quote", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: CORS }) : r.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(quote) }));
  await context.route("https://test.supabase.co/functions/v1/orders", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: CORS }) : r.fulfill({ status: 201, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(placed) }));
  await page.goto("/customer/");
  await add(page, "Butter Chicken").click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await page.getByLabel("Phone").fill("9876543210");
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  close(net);
  await page.waitForTimeout(1500);
  await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  await expect(page.getByText("Your bill was cleared")).toHaveCount(0);
});
