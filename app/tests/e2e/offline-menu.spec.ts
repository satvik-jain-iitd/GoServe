// The customer app keeps its page and its menu for a phone without internet (moved from the demo console on 24 Dec 2026: the worker belongs to the four apps).
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

for (const theme of ["day", "night"]) {
  test(`${theme}: the app and the menu still show with the network off, with no broken picture, and it says so`, async ({ page, context }) => {
    await context.addInitScript((t) => { try { localStorage.setItem("gs-theme", t); } catch { /* the default theme shows */ } }, theme);
    const net = await setup(context, page);
    await page.goto("/customer/");
    await expect(page.getByRole("heading", { name: "Butter Chicken" })).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(500);
    net.state.menuUp = false;
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Butter Chicken" })).toBeVisible();
    await expect(page.getByText(/No (internet|connection)/i).first()).toBeVisible();
    expect(await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length)).toBe(0);
  });
}
