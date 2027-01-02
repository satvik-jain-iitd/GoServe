import { expect, test } from "@playwright/test";
import { setup } from "./helpers";

// Story 2065: a pull down on the home must not open a gap under the top bar (owner, 1 Jan 2027). The iPhone bounce cannot be driven here, so the rule that stops it is read from the engine.
test("story 2065: the page under the top bar does not bounce on a pull (iPhone 13 WebKit)", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  const scroll = page.locator(".ui-top + .ui-scroll");
  await expect(scroll).toBeVisible();
  expect(await scroll.evaluate((el) => getComputedStyle(el).overscrollBehaviorY)).toBe("none");
});
