// Story 2039: tests that a CI run at midnight India time used to meet by chance, now on a fixed page clock that crosses midnight.
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { ID, SESSION, order, setup } from "./helpers";

const NIGHT = new Date("2026-10-24T18:29:30Z");   // 23:59:30 India on a past day, so the test session is still valid
const T = NIGHT.toISOString();
const ago = (s: number) => new Date(NIGHT.getTime() - s * 1000).toISOString();
const crossMidnight = async (page: Page) => { for (let s = 0; s < 40; s++) { await page.clock.runFor(1_000); await page.waitForTimeout(25); } };   // 00:00:10 the next day, second by second: a read has an end (10 s), so the answers get time to come
const atNight = async (context: BrowserContext, page: Page, orders: object[]) => {
  const net = await setup(context, page, orders);
  net.state.clockAt = NIGHT.getTime();
  await page.clock.install({ time: NIGHT });
  await page.clock.pauseAt(new Date(NIGHT.getTime() + 1_000));
  return net;
};

test("S3 across midnight India: the tracker has a timeline, an estimate and the short order number", async ({ page, context }) => {
  const net = await atNight(context, page, [order("preparing", ago(60), ago(120))]);
  net.state.tracking = { eta_lo_min: 20, eta_hi_min: 30, eta_late: false, updated_at: ago(5) };
  await page.goto("/customer/");
  await crossMidnight(page);
  await expect(page.getByRole("heading", { name: "Your order", exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Order progress" }).locator('[aria-current="step"]')).toHaveText("CookingNow");
  await expect(page.getByText("20 min", { exact: true })).toBeVisible();
  await expect(page.getByText(`No. ${ID.slice(0, 8)}`).first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(ID);
});

const IDS = [ID, "0a0a0a0a-1111-4222-8333-444444444444", "0b0b0b0b-1111-4222-8333-444444444444"];
const packet = (i: number, status: string) => ({ ...order(status, T, ago(600 - i * 60)), id: IDS[i], rider_id: SESSION, customer_name: `Customer ${i + 1}`, address: `House ${i + 1}, Lajpat Nagar II` });
const KITCHEN = { id: "k", name: "Tau Ka Dhaba", address: "C-4, Lajpat Nagar II", phone: "9876500000", pin_codes: ["110016"], open: true, active: true, opens_at: null, closes_at: null };

test("RT5 across midnight India: Could not deliver? at the second door marks only that order, and the third door shows", async ({ page, context }) => {
  const net = await atNight(context, page, [{ ...packet(0, "delivered"), delivered_at: T }, packet(1, "out_for_delivery"), packet(2, "out_for_delivery")]);
  net.state.kitchens = [KITCHEN];
  await page.goto("/rider/");
  await crossMidnight(page);
  await expect(page.getByText("Customer 2")).toBeVisible();
  await page.getByRole("button", { name: "Could not deliver?" }).click();
  await page.getByRole("button", { name: "Nobody at the door" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Not delivered", exact: true }).click();
  await expect(page.getByText("Customer 3")).toBeVisible();
  expect(net.calls.rpc.filter((c) => c.name === "rider_refused_v2").map((c) => c.body)).toEqual([{ p_order: IDS[1], p_code: "nobody", p_note: null }]);
  expect(net.calls.status).toEqual([]);
});

// Story #229: a kitchen with no hours ends the rider's day at midnight. Cash not handed over moves from Today to the older-cash line.
test("Story 229 at midnight India: a cash delivery of 23:59 leaves Today and shows as Purana cash baaki", async ({ page, context }) => {
  const net = await atNight(context, page, [{ ...order("delivered", ago(20), ago(1200)), delivered_at: ago(20), rider_id: SESSION, customer_name: "Rahul Verma", paid_by: "cash", total_paise: 64000 }]);
  net.state.kitchens = [KITCHEN];
  await page.goto("/rider/");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Order 0f0f/ })).toBeVisible();
  await expect(page.getByTestId("cash")).toContainText("₹640");
  await expect(page.getByTestId("older-cash")).toHaveCount(0);
  await crossMidnight(page);
  await expect(page.getByRole("button", { name: /^Order 0f0f/ })).toHaveCount(0);
  await expect(page.getByTestId("older-cash")).toContainText("Purana cash baaki");
  await expect(page.getByTestId("older-cash")).toContainText("₹640");
});
