// Story #1793: a paid-online order GoServe cancelled shows the true money fact; pay-at-door keeps "Nothing to pay".
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { order, setup } from "./helpers";

const SHOT = "/Users/satvikjain/Documents/GoServe/.worktrees/hc/.claude/handoff/dev/1793-money-390x844.png";
const base = { ...order("cancelled", "2020-01-01T10:02:00Z"), cancelled_by: "admin", cancel_reason: "Out of stock tonight.", total_paise: 64000 };

async function open(context: BrowserContext, page: Page, extra: object, after?: () => Promise<unknown>) {
  await setup(context, page, [{ ...base, ...extra }]);
  await after?.();
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.locator(".ui-declined")).toBeVisible();
}

test("R1 paid online + admin cancel: Coming back to you, two full-ink lines, no grey line", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(context, page, { payment_method: "online", paid_at: "2026-11-10T09:00:00Z" });
  await expect(page.locator(".ui-slip-total")).toContainText("Coming back to you");
  await expect(page.locator(".ui-slip-total")).toContainText("₹640");
  await expect(page.locator(".ui-slip-total")).not.toContainText("Nothing to pay");
  const ps = page.locator(".ui-declined p");
  await expect(ps.nth(1)).toHaveText("“Out of stock tonight.”");
  await expect(ps.nth(2)).toHaveText("You paid ₹640 online.");
  await expect(ps.nth(3)).toHaveText("We are sending your ₹640 back.");
  await expect(ps.nth(4)).toHaveClass(/ui-declined-when/);
  await expect(page.getByText("Nothing was charged.")).toHaveCount(0);
  await page.screenshot({ path: SHOT });
});

test("R2 pay at door + admin cancel keeps Nothing to pay and Nothing was charged (AC-2)", async ({ page, context }) => {
  await open(context, page, {});
  await expect(page.locator(".ui-slip-total")).toContainText("Nothing to pay");
  await expect(page.getByText("Nothing was charged.")).toBeVisible();
  await expect(page.getByText("You paid")).toHaveCount(0);
});

test("R3 History row of the paid cancelled order shows no price, same true word (AC-3)", async ({ page, context }) => {
  await setup(context, page, [{ ...base, payment_method: "online", paid_at: "2026-11-10T09:00:00Z" }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  const row = page.locator(".ui-order-row").first();
  await expect(row).toContainText("Cancelled");
  await expect(row).not.toContainText("₹");
});

test("R4 the total row keeps its box (no layout shift)", async ({ page, context }) => {
  await open(context, page, {});
  const a = (await page.locator(".ui-slip-total").boundingBox())!;
  await open(context, page, { payment_method: "online", paid_at: "2026-11-10T09:00:00Z" });
  const b = (await page.locator(".ui-slip-total").boundingBox())!;
  expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
});

test("R5 story 2076: once the money left, it says so, with the bank's days", async ({ page, context }) => {
  await open(context, page, { payment_method: "online", paid_at: "2026-11-10T09:00:00Z" }, () => context.route(/rest\/v1\/payments/, (r) => r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ order_id: base.id, status: "refunded" }]) })));
  await expect(page.getByText("We sent your ₹640 back. Your bank may take 5 to 7 days.", { exact: true })).toBeVisible();
});

test("R6 story 2076: before the tap, the cancel sheet promises nothing as done", async ({ page, context }) => {
  await setup(context, page, [{ ...order("placed"), payment_method: "online", paid_at: "2026-11-10T09:00:00Z" }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: /^Cancel/ }).click();
  await expect(page.getByRole("dialog")).toContainText("We will send your ₹640 back.");
});

for (const status of ["late", "refunded"])
  test(`R7 story 2076: no paid time but a ${status} payment: money came, so the slip never says it is not taken`, async ({ page, context }) => {
    await setup(context, page, [{ ...base, payment_method: "online", paid_at: null }]);
    await context.route(/rest\/v1\/payments/, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ order_id: base.id, status }]) })));
    await page.goto("/customer/");
    await page.getByRole("button", { name: "History" }).click();
    await page.getByRole("button", { name: /Butter Chicken/ }).click();
    await expect(page.locator(".ui-slip-total")).toContainText("₹640");
    await expect(page.getByText(status === "refunded" ? "We sent your ₹640 back. Your bank may take 5 to 7 days." : "We are sending your ₹640 back.", { exact: true })).toBeVisible();
    await expect(page.getByText(/not taken/)).toHaveCount(0);
  });

test("R8 story 2076: declined while not paid: no day is promised", async ({ page, context }) => {
  const o = { ...order("placed"), payment_method: "online", paid_at: null };
  const net = await setup(context, page, [o]);
  await context.route(/rest\/v1\/payments/, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "[]" })));   // no money is known
  await page.goto("/customer/");
  await expect(page.locator(".ui-slip")).toBeVisible();
  await page.waitForTimeout(1500);
  Object.assign(net.state.orders[0] as object, { status: "cancelled", cancelled_by: "admin", cancel_reason: "Out of stock tonight.", updated_at: new Date().toISOString() });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("If your money was taken, we will send it back.", { exact: true })).toBeVisible();
  await expect(page.getByText(/5 to 7/)).toHaveCount(0);
});

test("R9 story 2076: the payment read fails: the order stays in History and no money is claimed", async ({ page, context }) => {
  await setup(context, page, [{ ...base, payment_method: "online", paid_at: null }]);
  await context.route(/rest\/v1\/payments/, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" })));
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByText("If your money was taken, we will send it back.", { exact: true })).toBeVisible();
  await expect(page.getByText(/You paid|We are sending/)).toHaveCount(0);
});
