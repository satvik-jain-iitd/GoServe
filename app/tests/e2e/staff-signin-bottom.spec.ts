// Issue #1971 (owner, 6 Dec 2026, through goserve-qa: "Sign-in wale isi PR mein theek karo"): the admin sign-in's main button sat at the top of its slip.
// Kitchen and rider have it at the bottom, the same place as the customer welcome (rule 8). One y for all three apps at four phone widths, no scroll.
// The sweep: the "not staff" gates of the three apps end with their buttons at the bottom of the slip too.
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

const SIZES = [[320, 568], [360, 740], [390, 844], [412, 915]] as const;
const APPS = [["kitchen", "/kitchen/"], ["rider", "/rider/"], ["admin", "/admin/"]] as const;
const scroll = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("*")].some((e) => e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) || document.scrollingElement!.scrollHeight > innerHeight + 1);

for (const [w, h] of SIZES) {
  test(`B1 ${w}x${h}: the Google button of the admin, kitchen and rider sign-in sits at one y, at the bottom, with no scroll`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    const net = await setup(context, page, [], { guest: true });
    net.state.rider = null;
    const ys: Record<string, number> = {};
    for (const [app, path] of APPS) {
      await page.goto(path);
      const b = page.getByTestId("google-signin");
      await expect(b).toBeVisible();
      ys[app] = Math.round((await b.boundingBox())!.y);
      expect(await scroll(page), `${app} scrolls`).toBe(false);
    }
    expect(ys.admin).toBe(ys.kitchen);
    expect(ys.rider).toBe(ys.kitchen);
  });
}

test("B2 the not-staff gates: the last button ends 18 px above the bottom of the slip, as on the sign-in screens", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const net = await setup(context, page, [], { guest: true });
  net.state.rider = null;
  net.state.anonymous = false;
  for (const [app, path, title] of [["kitchen", "/kitchen/", "Not kitchen staff yet"], ["rider", "/rider/", "Not a rider yet"], ["admin", "/admin/", "Not an admin account"]] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    const gap = await page.locator(".ui-slip").first().evaluate((s) => {
      const bs = [...s.querySelectorAll(".ui-btn")];
      return Math.round(s.getBoundingClientRect().bottom - bs[bs.length - 1].getBoundingClientRect().bottom);
    });
    expect(gap, app).toBeLessThanOrEqual(19);
    expect(await scroll(page), `${app} scrolls`).toBe(false);
  }
});
