// Story #1261 (board P6-BillDoor): the bill says how you pay at the door, nothing is charged now. It lists only the methods Admin has on; no Card, no online pay flow.
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";
import { STEPS } from "./screensSteps";

const toBill = async (page: Page, context: Parameters<typeof setup>[0], methods?: string[], over: Record<string, unknown> = {}) => {
  const net = await setup(context, page);
  if (methods) net.state.doorMethods = methods;
  Object.assign(net.state, over);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  await page.getByLabel("Phone").fill("9876543210");
  return net;
};
const group = (page: Page) => page.getByRole("radiogroup", { name: "How you pay" });

test("S7 a declined pay-at-door order says nothing was charged and never 'paid online'", async ({ page, context }) => {
  await STEPS.declined(context, page, "/customer/");
  await expect(page.getByText("Nothing was charged.")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/paid online/i);
});

// Loan (rule 20, epic #1259): the online payment code stays in the app, dormant, because online pay comes back later (owner, 10 Nov 2026: "abhi sirf"). No bill reaches it now.
// Orders already placed online must still show their paid state.
test("S8 an order that was placed online and paid still reads Paid online on its slip", async ({ page, context }) => {
  const paid = { ...(await import("./helpers")).order("placed"), payment_method: "online", paid_at: "2026-11-10T09:00:00Z" };
  await setup(context, page, [paid]);
  await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();   // an open order resumes on its slip
  await expect(page.getByText("Paid online", { exact: true })).toBeVisible();
});

test("S9 a declined order that was paid online says what comes back (story 1793)", async ({ page, context }) => {
  const o = { ...(await import("./helpers")).order("cancelled", "2020-01-01T10:02:00Z"), payment_method: "online", paid_at: "2026-11-10T09:00:00Z", cancel_reason: "We are out of butter chicken tonight, so this order cannot be made." };
  await setup(context, page, [o]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByText("We are sending your ₹640 back.", { exact: true })).toBeVisible();   // #2076: no day is promised before the money left
  await expect(page.getByText("Nothing was charged.")).toHaveCount(0);
});

test("S10 a delivered order the rider took UPI for reads Paid by UPI at the door", async ({ page, context }) => {
  const o = { ...(await import("./helpers")).order("delivered", "2020-01-01T10:30:00Z"), paid_by: "upi_door" };
  await setup(context, page, [o]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByText("Paid by UPI at the door", { exact: true })).toBeVisible();
});

test("S11 a delivered order the customer confirmed, with no way recorded yet, reads Paid at the door, never Cash paid (story 1293)", async ({ page, context }) => {
  const o = { ...(await import("./helpers")).order("delivered", "2020-01-01T10:30:00Z"), paid_by: null };
  await setup(context, page, [o]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByText("Paid at the door", { exact: true })).toBeVisible();
  await expect(page.getByText("Cash paid")).toHaveCount(0);
});
