// Story S11 of epic 1953: the tagline is one line on a 360 px phone (today "mins" drops to a second line).
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

for (const w of [320, 360, 375, 384, 390, 412, 430]) {
  test(`S11 tagline is one line at ${w} px wide`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await setup(context, page, [], { guest: true });
    await page.goto("/customer/");
    const k = page.locator(".ui-kicker, .ui-welcome-kicker", { hasText: "Hot meals from our kitchen" }).first();
    await expect(k).toBeVisible();
    const lines = await k.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set(Array.from(r.getClientRects()).map((x) => Math.round(x.top))).size; });
    expect(lines).toBe(1);
    // CI, 6 Dec 2026: Linux Chromium rounds each letter's width to a whole pixel, a Mac does not, so a line that fits on the Mac wrapped on Linux at 375 px.
    // Below 390 px every letter must be a whole number of pixels wide: then both measure the same line, and this check on a Mac speaks for Linux too.
    const m = await k.evaluate((e) => { const s = document.createElement("span"); s.textContent = e.textContent; s.style.cssText = "white-space:nowrap;position:absolute"; e.appendChild(s); const t = s.getBoundingClientRect().width; s.remove(); return { per: t / e.textContent!.length, room: e.clientWidth - t }; });
    if (w < 390) expect(Math.abs(m.per - Math.round(m.per))).toBeLessThan(0.01);
    expect(m.room).toBeGreaterThanOrEqual(0);
  });
}
