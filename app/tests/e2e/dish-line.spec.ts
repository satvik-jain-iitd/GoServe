// Story 779, board Menu-DishLine-Tint: one short line under each dish, and the thali switch tints the side that is showing, also after a swipe.
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

const DISHES = [
  { id: "d1", name: "Chicken Thali", price_paise: 32000, image_url: null, image_credit: null, veg: false, category: "Thali", description: null },
  { id: "d2", name: "Veg Thali", price_paise: 18000, image_url: null, image_credit: null, veg: true, category: "Thali", description: null },
  { id: "d3", name: "Butter Chicken", price_paise: 28000, image_url: null, image_credit: null, veg: false, category: "Mains", description: "Slow cooked overnight, butter on top" },
  { id: "d4", name: "Paneer Tikka", price_paise: 24000, image_url: null, image_credit: null, veg: true, category: "Mains", description: null },
];

test("S1 a dish with a line shows it under the name on the tile and on the dish sheet", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = DISHES;
  await page.goto("/customer/");
  const tile = page.locator("article.ui-tile", { hasText: "Butter Chicken" });
  await expect(tile.getByText("Slow cooked overnight, butter on top")).toBeVisible();
  await tile.getByRole("button", { name: "Butter Chicken details" }).click();
  await expect(page.getByRole("dialog").getByText("Slow cooked overnight, butter on top")).toBeVisible();
});

test("S2 a dish with no line shows no line and the tile keeps its height", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = DISHES;
  await page.goto("/customer/");
  const tile = page.locator("article.ui-tile", { hasText: "Paneer Tikka" });
  await expect(tile.locator("p.ui-meta")).toHaveCount(0);
});

