// Story S11 of epic 1953: the tagline is one line on a 360 px phone (today "mins" drops to a second line).
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

for (const w of [360, 375, 390, 412, 430]) {
  test(`S11 tagline is one line at ${w} px wide`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await setup(context, page, [], { guest: true });
    await page.goto("/customer/");
    const k = page.locator(".ui-kicker, .ui-welcome-kicker", { hasText: "Hot meals from our kitchen" }).first();
    await expect(k).toBeVisible();
    const lines = await k.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set(Array.from(r.getClientRects()).map((x) => Math.round(x.top))).size; });
    expect(lines).toBe(1);
  });
}
