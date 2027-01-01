// Story B2 (#158): the customer app asks for a pin code, finds the kitchen that serves it and shows that kitchen's menu.
import { test, expect } from "@playwright/test";
import { setup, typePlace } from "./helpers";

test("S2 a pin code that no kitchen serves says so and is remembered", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await page.goto("/customer/");
  await typePlace(page, "110099");
  await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible();   // story #1049, board NK-A
  await expect(page.getByText(/We will tell you|We add pin codes every week/)).toHaveCount(0);   // no waitlist exists yet, so no promise (M.3, #322)
  expect(await page.evaluate(() => window.localStorage.getItem("gs-pin"))).toBe("110099");
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toHaveCount(0);
});

test("S6 the demo console at / still shows the menu with no pin code question", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await page.goto("/console/");
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where does the food go?" })).toHaveCount(0);
});

test("S7 a demo kitchen is shown on its real pin code (story #283)", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.kitchens = [{ id: "s-1", name: "Saket Rasoi", address: null, phone: null, pin_codes: ["110016"], open: true, active: true, lat: null, lng: null, synthetic: true }];
  await page.goto("/customer/");
  await typePlace(page, "110016");
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();   // the demo kitchen's menu opens; its name is back-end (story #668)
  await expect(page.getByText("Not in 110016 yet")).toHaveCount(0);
});
