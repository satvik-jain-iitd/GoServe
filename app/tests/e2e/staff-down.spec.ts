// #1235 gap 1, #1225: a failed read is "Could not load" with Try again, never "you are not on the list". A new cook's first open hears orders.
import { expect, test, type BrowserContext } from "@playwright/test";
import { order, setup } from "./helpers";

const broken = async (context: BrowserContext, url: RegExp) => {
  const line = { down: true };
  await context.route(url, (r) => (line.down && r.request().method() !== "OPTIONS" ? r.fulfill({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" }) : r.fallback()));
  return line;
};

for (const [path, url, no] of [["/kitchen/", /rest\/v1\/kitchen_staff/, "Not kitchen staff yet"], ["/rider/", /rest\/v1\/riders/, "Not a rider yet"], ["/admin/", /rest\/v1\/rpc\/is_admin/, "Not an admin account"]] as const)
  test(`${path}: a failed read says "Could not load", and Try again opens it`, async ({ page, context }) => {
    const net = await setup(context, page, []); Object.assign(net.state, { anonymous: false, kitchen: "k-1", admin: true });
    const line = await broken(context, url);
    await page.goto(path);
    await expect(page.getByText("Could not load", { exact: true })).toBeVisible();
    await expect(page.getByText(no)).toHaveCount(0);
    line.down = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Could not load", { exact: true })).toHaveCount(0);
    await expect(page.getByText(no)).toHaveCount(0);
  });

test("a new cook: the invite is claimed at the first open, and the waiting order shows", async ({ page, context }) => {
  const now = new Date().toISOString();
  const net = await setup(context, page, [order("placed", now, now)]); Object.assign(net.state, { anonymous: false, claimGrant: "kitchen" });
  await page.goto("/kitchen/");
  await expect(page.getByRole("button", { name: /^Accept/ })).toBeVisible({ timeout: 15_000 });
});

for (const [path, no] of [["/kitchen/", "Not kitchen staff yet"], ["/rider/", "Not a rider yet"], ["/admin/", "Not an admin account"]] as const)
  test(`${path}: no connection says "Could not load" to a signed-in person, never a sign-in button`, async ({ page, context }) => {
    const net = await setup(context, page, []); Object.assign(net.state, { anonymous: false, kitchen: "k-1", admin: true });
    await page.goto(path);
    await expect(page.getByText(no)).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    await context.route(/\/(rest|auth)\/v1\//, (r) => r.abort("internetdisconnected"));
    await page.reload();
    await expect(page.getByText("Could not load", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  });
