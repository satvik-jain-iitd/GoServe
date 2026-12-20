// Story #2010: the "out for delivery" tag in the admin Orders list must be read at Night. Measured in a real browser:
// the computed text colour against the tag's own background, 4.5:1 or more in Day and Night, and Day exactly as before (white).
// The kitchen lists never hold an order once a rider has it (New, Cooking and Ready only), so the tag is measured where it shows.
// TAG_OUT=<dir> also writes a picture of each list, for the PR's before and after.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { order, setup } from "./helpers";

const lum = (rgb: string) => { const c = rgb.match(/\d+/g)!.slice(0, 3).map(Number).map((v) => v / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

type Open = (context: BrowserContext, page: Page) => Promise<void>;
const LISTS: [string, Open][] = [
  ["admin", async (c, p) => {
    const net = await setup(c, p, [order("out_for_delivery")]);
    net.state.admin = true;
    await p.goto("/admin/");
  }],
];

for (const theme of ["day", "night"] as const) {
  for (const [name, open] of LISTS) {
    test(`${theme} ${name}: the out for delivery tag reads on its fill`, async ({ page, context }) => {
      await context.addInitScript((t) => localStorage.setItem("gs-theme", t), theme);
      await open(context, page);
      const tag = page.locator(".ui-tag.out").first();
      await expect(tag).toBeVisible();
      const [text, bg, paper] = await tag.evaluate((el) => {
        const probe = document.createElement("span"); probe.style.color = "var(--gs-paper)"; document.body.append(probe);
        const p = getComputedStyle(probe).color; probe.remove();
        return [getComputedStyle(el).color, getComputedStyle(el).backgroundColor, p];
      });
      if (process.env.TAG_OUT) await page.screenshot({ path: `${process.env.TAG_OUT}/${theme}-${name}.png`, animations: "disabled" });
      if (theme === "day") expect(text).toBe(paper);
      expect(ratio(text, bg), `${name} ${theme}: ${text} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    });
  }
}
