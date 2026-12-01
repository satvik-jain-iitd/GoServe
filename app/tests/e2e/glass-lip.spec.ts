// Story 1899 (owner 1 Dec 2026, "fix it everywhere"): the glass lip under the header and over the foot never lies over a card, a row or text when the screen is at rest.
// The lip is a 12 px frosted strip (@layer gs-glass). It shows only while content scrolls under it. Measured on every screen in docs/screens.txt (all four roles), in chromium; WebKit runs the kitchen, menu and bill.
import { test, expect } from "@playwright/test";
import { STEPS, screens, NINE } from "./screensSteps";
import { lipsOverContent } from "./lipMeasure";
import { setup } from "./helpers";

for (const s of screens) {
  test(`lip ${s.name}: at rest no frosted strip lies over a card, a row or text`, async ({ page, context }) => {
    await page.clock.install({ time: NINE });
    await page.setViewportSize({ width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    expect(await lipsOverContent(page)).toEqual([]);
  });
}

test("the lips still show while content scrolls under them (the glass stays)", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const net = await setup(context, page);
  net.state.menu = Array.from({ length: 14 }, (_, i) => ({ id: `d${i}`, name: `Dish ${i}`, price_paise: 10000, image_url: null, image_credit: null, veg: true, category: i < 7 ? "Mains" : "Rice" })) as never;
  await page.goto("/customer/");
  await page.getByText("Dish 0").waitFor();
  await page.locator(".ui-scroll").first().evaluate((el) => { el.scrollTop = 200; });
  await page.waitForTimeout(500);
  const op = await page.evaluate(() => ({ top: getComputedStyle(document.querySelector(".ui-head, .ui-top")!, "::after").opacity, foot: getComputedStyle(document.querySelector(".ui-tabs")!, "::before").opacity }));
  expect(op).toEqual({ top: "1", foot: "1" });
});
