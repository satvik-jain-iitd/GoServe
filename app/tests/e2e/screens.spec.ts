// Story 821: every screen listed in docs/screens.txt is rendered and compared with its accepted picture (tests/e2e/screens-baseline).
// A screen that changed without anyone meaning it turns the App job red. Adding a screen means adding a line to docs/screens.txt, not a spec.
// SCREENS_OUT=<dir> also writes each render there (scripts/screens.sh), so the render can be looked at without the comparison.
import { test, expect } from "@playwright/test";
import { atNine, NINE, STEPS, screens } from "./screensSteps";


test("every screen in docs/screens.txt is listed with a known setup step", () => {
  expect(screens.length).toBeGreaterThan(0);
  for (const s of screens) expect(Object.keys(STEPS), `${s.name}: unknown setup step "${s.step}"`).toContain(s.step);
});

for (const s of screens) {
  test(`screen ${s.name} matches its accepted picture`, async ({ page, context }) => {
    await page.clock.install({ time: NINE }); atNine.add(page);
    await page.setViewportSize({ width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".ui-start")).toHaveCount(0);               // design review card CR-0005: the customer app's start screen (the name) has left
    await expect(page.locator(".ui-thali:not(.ready)")).toHaveCount(0);   // card CR-0004: a thali shows only once its seven pictures are here
    if (process.env.SCREENS_OUT) await page.screenshot({ path: `${process.env.SCREENS_OUT}/${s.name}.png`, animations: "disabled" });   // epic 1953: the render the reviewer reads is taken as the compare takes it; a moving thali was caught before its plate came in
    if (process.env.SCREENS_RENDER_ONLY) return;
    await expect(page).toHaveScreenshot(`${s.name}.png`);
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
