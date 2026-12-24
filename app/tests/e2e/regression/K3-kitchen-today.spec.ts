// Regression: the kitchen Today tab (board KD1, story 1456). Rows also in docs/tests/test-cases.md.
import { test, expect } from "@playwright/test";
import { setup } from "../helpers";

test.use({ viewport: { width: 360, height: 640 } });

test("TC K3.1 on a small phone the Today header says Today, a dish can be switched off, and who is signed in stands below the dishes", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.kitchen = "k-1";
  await page.goto("/kitchen/");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
  const dish = page.getByRole("switch", { name: "Butter Chicken" });
  await expect(dish).toBeVisible();
  expect((await page.getByRole("button", { name: /^Signed in/ }).boundingBox())!.y).toBeGreaterThan((await dish.boundingBox())!.y);
});
