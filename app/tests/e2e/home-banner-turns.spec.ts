// Story 2067: the banner photo turns every 3.2 s, also while the home page draws itself again (owner, 1 Jan 2027: "the photo stays on one picture").
import { expect, test } from "@playwright/test";
import { setup } from "./helpers";

test("story 2067: the photo turns while you keep adding dishes", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  const shown = page.locator(".ui-banner .ui-reel > img.on");
  const first = await shown.getAttribute("src");
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  for (let i = 0; i < 5; i++) { await page.waitForTimeout(1000); await page.getByRole("button", { name: /^(Add one|More|\+).*Butter Chicken|Butter Chicken.*(more|\+)/i }).first().click(); }
  expect(await shown.getAttribute("src")).not.toBe(first);
});
