// Story 1899: the lip check on WebKit, the iPhone engine: menu, bill and orders at rest show no frosted strip over content.
import { test, expect } from "@playwright/test";
import { STEPS, screens, NINE } from "./screensSteps";
import { lipsOverContent } from "./lipMeasure";

for (const s of screens.filter((x) => ["menu", "bill", "orders", "account"].includes(x.name))) {
  test(`lip ${s.name} (WebKit): at rest no frosted strip lies over a card, a row or text`, async ({ page, context }) => {
    await page.clock.install({ time: NINE });
    await page.setViewportSize({ width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    expect(await lipsOverContent(page)).toEqual([]);
  });
}
