// #2070: no scroll bar shows in any of our apps. One shared rule.
import { expect, test } from "@playwright/test";
import { setup } from "./helpers";

for (const path of ["/customer/", "/kitchen/", "/rider/", "/admin/"])
  test(`${path}: nothing that scrolls draws a bar`, async ({ page, context }) => {
    const net = await setup(context, page, []); Object.assign(net.state, { anonymous: false, kitchen: "k-1", admin: true });
    await page.goto(path);
    await expect(page.locator(".ui-scroll").first()).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll(".ui-scroll")].map((e) => getComputedStyle(e).scrollbarWidth))).not.toContain("auto");
  });
