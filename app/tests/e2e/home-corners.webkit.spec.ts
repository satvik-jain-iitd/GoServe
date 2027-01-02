// #2085: on the home screen, a small scroll showed page colour in the round corners of the top bar, and a pale lip under it.
import { expect, test } from "@playwright/test";
import { menu12 } from "./locked/menu12";
import { NINE } from "./screensSteps";

for (const theme of ["day", "night"]) for (const y of [6, 14, 40]) test(`home ${theme}: after ${y} px of scroll the bar's corners show only the green ground`, async ({ context, page }) => {
  if (theme === "night") await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* blocked */ } });
  await page.clock.install({ time: NINE });
  await menu12(context, page);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0); await expect(page.locator(".ui-banner")).toBeVisible(); await page.waitForTimeout(1200);
  await page.locator(".ui-top + .ui-scroll").evaluate((el, top) => { el.scrollTop = top; }, y);
  await expect(page.locator(".ui-scroll[data-scrolled]")).toHaveCount(1); await page.waitForTimeout(400);   // the corners round in 160 ms
  const bar = (await page.locator(".ui-top").boundingBox())!;
  const shot = (await page.screenshot({ animations: "disabled" })).toString("base64");
  const seen = await page.evaluate(async ({ shot, bottom, width }) => {
    const img = new Image(); img.src = `data:image/png;base64,${shot}`; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d")!; g.drawImage(img, 0, 0);
    const k = img.width / innerWidth, at = (x: number) => Array.from(g.getImageData(Math.round(x * k), Math.round((bottom - 15) * k), 1, 1).data.slice(0, 3));
    return { left: at(0.4), right: at(width - 0.8), want: getComputedStyle(document.querySelector(".ui-top")!).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number), lip: getComputedStyle(document.querySelector(".ui-top")!, "::after").display };
  }, { shot, bottom: bar.y + bar.height, width: bar.width });
  for (const side of [seen.left, seen.right]) side.forEach((v, i) => expect(Math.abs(v - seen.want[i]), `corner ${side} is not ${seen.want}`).toBeLessThanOrEqual(24));   // the bar's soft shadow darkens it a little
  expect(seen.lip).toBe("none");
});
