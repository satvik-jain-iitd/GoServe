// #1225: the order list's own read of the staff row failed once at open, and the kitchen stayed on "No new orders" for good.
import { expect, test } from "@playwright/test";
import { order, setup } from "./helpers";

test("the order list's read of the staff row fails once: the waiting order still shows", async ({ page, context }) => {
  const now = new Date().toISOString();
  const net = await setup(context, page, [order("placed", now, now)]); net.state.anonymous = false; net.state.kitchen = "k-1";
  let seen = 0;   // the list reads first, the gate second
  await context.route(/rest\/v1\/kitchen_staff/, (r) => (r.request().method() === "GET" && ++seen === 1 ? r.fulfill({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" }) : r.fallback()));
  await page.goto("/kitchen/");
  await expect(page.getByRole("button", { name: /^Accept/ })).toBeVisible({ timeout: 15_000 });
});
