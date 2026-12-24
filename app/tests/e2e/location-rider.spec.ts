// Stories 1379 to 1381 and 1384 (CR-0034 and CR-0097 draw it now): the question where the food goes fits a short phone, and a customer who has a place never sees the search for a kitchen.
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

for (const [w, h] of [[360, 649], [360, 780], [390, 844]]) {
  test(`L4 at ${w} by ${h} the question and its two buttons fit; the page does not scroll`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await setup(context, page, [], { pin: null });
    await page.goto("/customer/");
    const button = page.getByRole("button", { name: "Use my current location" });
    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Search for my address" })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(false);
  });
}

test("L7 (1384) a returning customer with a saved address never sees Finding your kitchen", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: "110016" });
  net.state.addresses = [{ id: "h1", label: "Home", address: "Z-900, Sample Garden Colony", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" }];
  const seen: boolean[] = [];
  await page.goto("/customer/");
  for (let i = 0; i < 10; i++) { seen.push(await page.getByRole("heading", { name: "Finding your kitchen" }).isVisible()); await page.waitForTimeout(50); }
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
  expect(seen.some(Boolean)).toBe(false);
});
