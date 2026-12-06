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
    // CI, 6 Dec 2026: Linux Chromium sets this line about 1% wider than a Mac. 360 and 375 had 1.0% room and dropped "mins" on Linux; 390 had 1.27% and held.
    // So the line must leave 1.2% of the box free here too, or the Mac passes what Linux and a phone may wrap.
    const room = await k.evaluate((e) => { const s = document.createElement("span"); s.textContent = e.textContent; s.style.cssText = "white-space:nowrap;position:absolute"; e.appendChild(s); const t = s.getBoundingClientRect().width; s.remove(); return 1 - t / e.clientWidth; });
    expect(room).toBeGreaterThanOrEqual(0.012);
  });
}
