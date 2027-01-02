// CR-0192 (locked by the owner, 1 Jan 2027): the sign-in steps carry no photo; the answer starts at y = 150 and stays there, keyboard open or not.
import { expect, test } from "@playwright/test";
import { signinSetup, slip, toMobile } from "./signin-steps";

for (const [width, height] of [[412, 915], [360, 640]]) test(`CR-0192: the number step at ${width}x${height} has no photo and nothing moves`, async ({ page, context }) => {
  await page.setViewportSize({ width, height });
  await signinSetup(context, page, {}, {});
  await toMobile(page);
  await expect(slip(page).getByLabel("Mobile", { exact: true })).toBeVisible();
  await expect(page.locator(".ui-ask .ui-food, .ui-ask .ui-reel")).toHaveCount(0);
  const top = () => page.locator(".ui-ask-answer").evaluate((e) => e.getBoundingClientRect().top);
  expect(await top()).toBe(150);
  await slip(page).getByLabel("Mobile", { exact: true }).click();
  await page.setViewportSize({ width, height: height - 300 });   // the keyboard takes the room below
  expect(await top()).toBe(150);
});
