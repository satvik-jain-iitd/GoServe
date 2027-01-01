// Story 2073 (board: story 1999, frame A): the waiting screen fills a staff page too; it is never a small box under the header.
import { expect, test } from "@playwright/test";
import { admin } from "./adminCity";

test("story 2073: 'Is everything working?' waits on the whole screen (WebKit)", async ({ page, context }) => {
  await admin(context, page);
  await context.route("**/rest/v1/rpc/admin_working_v1", () => undefined);   // the answer never comes: the wait stays on screen
  await page.locator(".ui-tabs").getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: /^Is everything working/ }).click();
  const wait = page.locator(".ui-wait");
  await expect(wait).toBeVisible();
  const box = (await wait.boundingBox())!;
  expect([box.y, box.height]).toEqual([0, page.viewportSize()!.height]);
});
