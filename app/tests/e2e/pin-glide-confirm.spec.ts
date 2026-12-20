// Story 2033: a hand move keeps Confirm off until it rests, even when the first rest's timer ends during the move.
import { test, expect, type Locator, type Page } from "@playwright/test";
import { setup, NOON_INDIA } from "./helpers";

// The page clock is paused; it moves only in small steps until the thing is there (the story 2015 way).
const until = (page: Page, l: Locator) => expect.poll(async () => (await l.count()) > 0 || (await page.clock.runFor(50), false), { intervals: [50] }).toBe(true);

test("AC-1 while a hand still moves the map, Confirm stays off past the first rest's timer; AC-2 it comes back on after the move rests", async ({ page, context }) => {
  await setup(context, page);
  await page.clock.install({ time: NOON_INDIA });   // a past day, so the test session is still valid
  await page.clock.pauseAt(new Date(NOON_INDIA.getTime() + 1_000));
  await page.goto("/customer/");
  await until(page, page.getByRole("button", { name: "Add Butter Chicken" }));
  await expect.poll(async () => { await page.clock.runFor(500); return page.locator(".ui-start").count(); }).toBe(0);   // the start cover of CR-0001 to CR-0005 leaves by a timer; the clock stands still otherwise
  await page.getByRole("button", { name: /^(Home|Serving at)\b/ }).click();
  await until(page, page.getByRole("button", { name: "Add new address" }));
  await page.getByRole("button", { name: "Add new address" }).click();
  const map = page.locator(".ui-pinmap-map");
  await until(page, map.locator(".leaflet-pane"));   // the map is up and its first rest's 400 ms timer is out; the clock stands still here
  const confirm = page.getByRole("button", { name: "Confirm & proceed" });
  await expect(confirm).toBeDisabled();
  const b = (await map.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + 100); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 80, b.y + 100, { steps: 6 });   // the hand is still on the map
  await page.clock.runFor(1_000);   // the first rest's timer ends while the hand moves
  await expect(confirm).toBeDisabled();
  await page.mouse.up();
  await page.clock.resume();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByRole("dialog", { name: "Address details" })).toBeVisible();
});
