// The first thing a customer sees is our logo, not a white page (24 Dec 2026: a cheap phone on a slow line waited 3.8 s for the code while the logo's picture had been there for 2 s).
import { expect, test } from "@playwright/test";
import { setup } from "./helpers";

for (const theme of ["day", "night"] as const) test(`${theme}: the logo stands while the code is still on its way, in the place where the film has it, and never blinks when the film takes over`, async ({ page, context }) => {
  await context.addInitScript((t) => { try { localStorage.setItem("gs-theme", t); } catch { /* day */ } }, theme);
  await setup(context, page);
  let go = () => {}; const held = new Promise<void>((r) => { go = r; });
  await page.route(/\/assets\/main-.*\.js$/, async (r) => { await held; await r.continue(); });
  await page.goto("/customer/", { waitUntil: "commit" });
  const first = page.locator("img.gs-first");
  await expect(first).toHaveCSS("opacity", "1", { timeout: 3000 });
  expect(await first.getAttribute("src")).toBe(`/brand/lockup-${theme}.webp`);
  const at = await first.boundingBox();
  // From here on every frame is looked at: how strongly does a logo show?
  await page.evaluate(() => {
    const w = window as unknown as { seen: number[]; place: DOMRect | null }; w.seen = []; w.place = null;
    const look = () => {
      const one = document.querySelector<HTMLElement>("img.gs-first"), film = document.querySelector<HTMLElement>(".ui-open-logo.letters");
      if (film && !w.place) w.place = film.getBoundingClientRect();
      w.seen.push(Number(getComputedStyle(one ?? film ?? document.body).opacity) * (one || film ? 1 : 0));
      if (w.seen.length < 40 || !film) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  go();
  await expect(page.locator(".ui-open")).toBeVisible();
  await expect.poll(() => page.evaluate(() => { const w = window as unknown as { seen: number[]; place: DOMRect | null }; return w.place ? w.seen.length : 0; })).toBeGreaterThan(8);
  const { seen, place } = await page.evaluate(() => { const w = window as unknown as { seen: number[]; place: DOMRect }; const i = w.seen.length; return { seen: w.seen.slice(0, i), place: { x: w.place.x, y: w.place.y, width: w.place.width, height: w.place.height } }; });
  for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(place[k] - at![k]), k).toBeLessThan(1);
  const until = seen.findIndex((o, i) => i > 0 && o < 0.99);   // the film lets the letters go in its own time; before that there is no blink
  const taken = seen.slice(0, until < 0 ? undefined : until);
  expect(taken.length, seen.join(" ")).toBeGreaterThan(8);
});

test("the other apps have no logo of the customer's opening in their page", async ({ page, context }) => {
  await setup(context, page);
  await page.route(/\/assets\/main-.*\.js$/, () => { /* never comes */ });
  for (const app of ["kitchen", "rider", "admin"]) { await page.goto(`/${app}/`, { waitUntil: "commit" }); await page.waitForTimeout(300); await expect(page.locator("img.gs-first")).toHaveCount(0); }
});
