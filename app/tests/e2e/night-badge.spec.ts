// Story #2009: at Night the bell and the pin on the lime-soft disc must be seen. Measured in a real browser: the computed
// colour of the mark against the disc's own background, 3:1 or more at Night, and Day exactly as before (the --md-primary colour).
// BADGE_OUT=<dir> also writes a picture of each screen, for the PR's before and after.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "./helpers";
import { STEPS } from "./screensSteps";

const lum = (rgb: string) => { const c = rgb.match(/\d+/g)!.slice(0, 3).map(Number).map((v) => v / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

type Open = (context: BrowserContext, page: Page) => Promise<void>;
const SCREENS: [string, string, Open][] = [
  ["alerts-ask", ".ui-bellbadge", (c, p) => STEPS["alerts-ask"](c, p, "/customer/")],
  ["first-open-ask", ".ui-pinbadge", (c, p) => STEPS["first-open-ask"](c, p, "/customer/")],
  ["kitchen-signin", ".ui-bellbadge", async (c, p) => { await setup(c, p, [], { guest: true }); await p.goto("/kitchen/"); await expect(p.getByRole("heading", { name: "Sign in to cook" })).toBeVisible(); }],
  ["rider-signin", ".ui-bellbadge", async (c, p) => { const net = await setup(c, p, [], { guest: true }); net.state.rider = null; await p.goto("/rider/"); await expect(p.getByRole("heading", { name: "Sign in to ride" })).toBeVisible(); }],
];

for (const theme of ["day", "night"] as const) {
  for (const [w, h] of [[412, 915], [360, 649]]) {
    for (const [name, sel, open] of SCREENS) {
      test(`${theme} ${w}x${h} ${name}: the mark on the lime disc reads`, async ({ page, context }) => {
        await context.addInitScript((t) => localStorage.setItem("gs-theme", t), theme);
        await page.setViewportSize({ width: w, height: h });
        await open(context, page);
        const disc = page.locator(sel).first();
        await expect(disc).toBeVisible();
        const [mark, bg, primary] = await disc.evaluate((el) => {
          const probe = document.createElement("span"); probe.style.color = "var(--md-primary)"; document.body.append(probe);
          const p = getComputedStyle(probe).color; probe.remove();
          return [getComputedStyle(el).color, getComputedStyle(el).backgroundColor, p];
        });
        if (process.env.BADGE_OUT) await page.screenshot({ path: `${process.env.BADGE_OUT}/${theme}-${w}x${h}-${name}.png`, animations: "disabled" });
        if (theme === "day") expect(mark).toBe(primary);
        expect(ratio(mark, bg), `${name} ${theme}: ${mark} on ${bg}`).toBeGreaterThanOrEqual(3);
      });
    }
  }
}
