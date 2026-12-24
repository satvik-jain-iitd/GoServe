// Story #935: the customer adds one optional note (allergies, spice, no onion, up to 200 characters) on the Bill; the kitchen reads it on the New row, the order sheet and the Cooking ticket.
import { test, expect } from "@playwright/test";
import { order, setup } from "./helpers";

const NOTE = "Less spicy please. No peanuts, allergy.";
const toBill = async (page: import("@playwright/test").Page) => {
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await page.getByLabel("Phone").fill("9876543210");
};

test("S1 the Bill has a folded note (CR-0055); its box holds 200 characters, and the note goes with the order", async ({ page, context }) => {
  const net = await setup(context, page);
  await toBill(page);
  await page.getByRole("button", { name: "Add a note for the kitchen" }).click();
  const box = page.getByLabel("Note for the kitchen (optional)");
  await expect(box).toBeFocused();
  await expect(box).toHaveAttribute("maxlength", "200");
  await expect(page.getByRole("button", { name: /Place order/ })).toBeEnabled();   // optional: empty is fine
  await box.fill(NOTE);
  await expect(page.getByText(`${NOTE.length} / 200`)).toBeVisible();
  await expect(page.getByText("The cook reads these exact words")).toHaveCount(0);   // story #1044
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect.poll(() => net.calls.place.length).toBe(1);
  expect(net.calls.place[0].body.instructions).toBe(NOTE);
});

test("S2 no note sends no note", async ({ page, context }) => {
  const net = await setup(context, page);
  await toBill(page);
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect.poll(() => net.calls.place.length).toBe(1);
  expect(net.calls.place[0].body.instructions).toBeUndefined();
});

test("S3 the server's plain line for a too long note shows on the Bill", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.reply = { status: 422, body: { ok: false, error: "instructions_too_long", message: "Keep the note to 200 characters." } };
  await toBill(page);
  await page.getByRole("button", { name: "Add a note for the kitchen" }).click();
  await page.getByLabel("Note for the kitchen (optional)").fill("x");
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.getByText("Keep the note to 200 characters.")).toBeVisible();
});

