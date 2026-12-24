// Story #934: what the customer reads after the kitchen's no, and after a cancel of his own. The cook's side is in kitchen-day.spec.ts.
import { test, expect } from "@playwright/test";
import { ID, order, setup } from "./helpers";

const REASON = "We are out of butter chicken tonight, so this order cannot be made.";

test("S4 the Orders row says Declined with the kitchen's line, and the slip shows the kitchen's words", async ({ page, context }) => {
  await setup(context, page, [{ ...order("cancelled", "2020-01-01T10:02:00Z"), cancel_reason: REASON }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.locator(".ui-order-row .ui-order-word.bad")).toHaveText("Declined");
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByRole("heading", { name: "Declined" })).toBeVisible();
  await expect(page.getByText(`“${REASON}”`)).toBeVisible();
  await expect(page.getByText("Nothing to pay")).toBeVisible();
  await expect(page.getByText("Nothing was charged.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Order something else" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try another kitchen" })).toHaveCount(0);
  await page.getByRole("button", { name: "Order something else" }).click();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" }).first()).toBeVisible();
});

test("S4b a customer's own cancel, recorded as cancelled_by customer, reads Cancelled with no quoted words", async ({ page, context }) => {
  await setup(context, page, [{ ...order("cancelled", "2020-01-01T10:02:00Z"), cancelled_by: "customer", cancel_reason: null }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.locator(".ui-order-row .ui-order-word.bad")).toHaveText("Cancelled");
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.locator(".ui-stamp")).toHaveText("Cancelled");   // story 1745: the title is Your order, the stamp says Cancelled
  await expect(page.getByRole("heading", { name: "Declined" })).toHaveCount(0);
});

test("S4c an old row whose reason is the text 'cancelled by customer' reads Cancelled", async ({ page, context }) => {
  await setup(context, page, [{ ...order("cancelled", "2020-01-01T10:02:00Z"), cancel_reason: "cancelled by customer" }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByRole("heading", { name: "Declined" })).toHaveCount(0);
});

test("S5 a customer's own cancel still says Cancelled", async ({ page, context }) => {
  await setup(context, page, [order("cancelled", "2020-01-01T10:02:00Z")]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.locator(".ui-order-row .ui-order-word.bad")).toHaveText("Cancelled");
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.locator(".ui-stamp")).toHaveText("Cancelled");   // story 1745: the title is Your order, the stamp says Cancelled
  await expect(page.getByText("Your order was cancelled. Nothing to pay.")).toHaveCount(0);
  await expect(page.getByText("Nothing to pay")).toHaveCount(1);
});
