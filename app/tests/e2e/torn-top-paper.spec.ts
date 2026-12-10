// Story #2021: the torn top of the slip is the slip's own paper (owner's design rule 11). Measured in a real browser:
// the polygon's computed fill equals the slip's computed background, in Day and Night, on the Bill and on an order page.
// The teeth's line (the polyline) keeps its colour. TORN_OUT=<dir> also writes a picture of each screen, for the PR.
import { test, expect } from "@playwright/test";
import { STEPS } from "./screensSteps";

const SCREENS: [string, string][] = [["bill", "/customer/"], ["cancelled", "/customer/"]];

for (const theme of ["day", "night"] as const) {
  for (const [w, h] of [[412, 915], [360, 640]]) {
    for (const [name, path] of SCREENS) {
      test(`${theme} ${w}x${h} ${name}: the torn top is the slip's own paper`, async ({ page, context }) => {
        await context.addInitScript((t) => localStorage.setItem("gs-theme", t), theme);
        await page.setViewportSize({ width: w, height: h });
        await STEPS[name](context, page, path);
        const slip = page.locator(".ui-slip:has(> .ui-torn-top)").first();
        await expect(slip).toBeVisible();
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
        const [fill, paper, line] = await slip.evaluate((el) => [
          getComputedStyle(el.querySelector(".ui-torn-top polygon")!).fill,
          getComputedStyle(el).backgroundColor,
          getComputedStyle(el.querySelector(".ui-torn-top polyline")!).stroke,
        ]);
        if (process.env.TORN_OUT) await page.screenshot({ path: `${process.env.TORN_OUT}/${theme}-${w}x${h}-${name}.png`, animations: "disabled" });
        expect(fill, `${name} ${theme}: teeth ${fill}, paper ${paper}, line ${line}`).toBe(paper);
      });
    }
  }
}
