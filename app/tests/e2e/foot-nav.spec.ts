// Item 12 (QA 1 Dec): the "Your order" foot is never cut off by the bottom tab bar or the screen edge. Measured, all statuses, short and tall phones.
import { test, expect } from "@playwright/test";
import { order, setup } from "./helpers";

for (const { width, height } of [{ width: 360, height: 560 }, { width: 360, height: 640 }, { width: 390, height: 844 }])
  for (const status of ["placed", "preparing", "ready", "out_for_delivery", "delivered"])
    test(`F-${status}-${width}x${height} the foot sits fully above the tab bar and inside the screen`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await setup(context, page, [{ ...order(status, new Date().toISOString(), new Date().toISOString()), rider_id: "r1" }]);
      await page.goto("/customer/");
      await page.waitForTimeout(600);
      const m = await page.evaluate(() => {
        const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; };
        const btns = [...document.querySelectorAll(".ui-bottom .ui-btn")].map((e) => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; });
        return { foot: r(".ui-bottom"), tabs: r(".ui-tabs"), btns, h: innerHeight };
      });
      console.log(status, width, height, JSON.stringify(m));
      if (!m.foot) return;
      expect(m.foot.bottom).toBeLessThanOrEqual(m.h + 0.5);
      if (m.tabs) expect(m.foot.bottom).toBeLessThanOrEqual(m.tabs.top + 0.5);
      for (const b of m.btns) { expect(b.top).toBeGreaterThanOrEqual(0); expect(b.bottom).toBeLessThanOrEqual((m.tabs?.top ?? m.h) + 0.5); }
    });
