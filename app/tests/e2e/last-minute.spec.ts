// Story #2013: a test run at any hour must give the same answer. The shared test kitchen (helpers.ts) must be open in
// the last minute of the India day too, so this run pins the page clock to 23:59:30 India.
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

test("story 2013: at 23:59 India the shared test kitchen is open and the menu shows", async ({ page, context }) => {
  await page.clock.install({ time: new Date("2026-12-09T23:59:30+05:30") });
  await setup(context, page);
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
  await expect(page.getByText("The kitchen is closed", { exact: true })).toHaveCount(0);
});
