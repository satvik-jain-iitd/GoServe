// Every screen listed in docs/screens.txt has a known way to it. Adding a screen means adding a line to docs/screens.txt, not a spec; card-inset, glass-lip, no-km-customer and overflow.webkit walk over the same list.
import { test, expect } from "@playwright/test";
import { atNine, NINE, STEPS, screens } from "./screensSteps";


test("every screen in docs/screens.txt is listed with a known setup step", () => {
  expect(screens.length).toBeGreaterThan(0);
  for (const s of screens) expect(Object.keys(STEPS), `${s.name}: unknown setup step "${s.step}"`).toContain(s.step);
});

// Only for scripts/screens.sh, which puts every screen side by side for a reader. What a screen must look like is held by tests/e2e/locked (the approved drawings, 24 Dec 2026); the pictures of the old look are gone.
if (process.env.SCREENS_OUT) for (const s of screens) {
  test(`screen ${s.name} is drawn`, async ({ page, context }) => {
    await page.clock.install({ time: NINE }); atNine.add(page);
    await page.setViewportSize({ width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".ui-thali:not(.ready)")).toHaveCount(0);   // card CR-0004: a thali shows only once its seven pictures are here
    await page.screenshot({ path: `${process.env.SCREENS_OUT}/${s.name}.png`, animations: "disabled" });
  });
}

test("story 1738: the orders screen holds a delivered row with Order again and a cancelled row, so its picture covers the button", async ({ page, context }) => {
  await page.clock.install({ time: NINE }); atNine.add(page);
  await page.setViewportSize({ width: 412, height: 915 });
  await STEPS.orders(context, page, "/customer/");
  await expect(page.getByRole("button", { name: "Order again" })).toHaveCount(1);
  await expect(page.getByText("Cancelled", { exact: true })).toHaveCount(1);
});

test("story 1745: the cancelled screen's foot holds Call support above Share feedback, so its picture covers both", async ({ page, context }) => {
  await page.clock.install({ time: NINE }); atNine.add(page);
  await page.setViewportSize({ width: 412, height: 915 });
  await STEPS.cancelled(context, page, "/customer/");
  await expect(page.getByRole("link", { name: /Call support/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Share feedback" })).toHaveCount(1);   // story 2003: a link to the form
});
