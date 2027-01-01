// Story 875: a cook or a rider who was invited is let in on the first Google sign-in. The admin's side is in admin-day.spec.ts, the database's in scripts/test_staff_invites.py.
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

test("S9 the first load of the kitchen app claims a waiting invite and opens the kitchen", async ({ page, context }) => {
  const net = await setup(context, page, []);
  net.state.anonymous = false;
  net.state.claimGrant = "kitchen";
  await page.goto("/kitchen/");
  await expect(page.getByRole("heading", { name: "No new orders" })).toBeVisible();   // the kitchen app opened
  expect(net.calls.rpc.filter((c) => c.name === "claim_my_invites")).toHaveLength(1);
  expect(net.state.kitchen).toBe("k-1");
});

test("S10 the first load of the rider app claims a waiting invite and opens the rider app", async ({ page, context }) => {
  const net = await setup(context, page, []);
  net.state.anonymous = false;
  net.state.rider = null;
  net.state.claimGrant = "rider";
  await page.goto("/rider/");
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();   // the rider app opened
  expect(net.calls.rpc.filter((c) => c.name === "claim_my_invites")).toHaveLength(1);
});

test("S11 with no invite waiting the gate still says the account is not staff, after one claim try", async ({ page, context }) => {
  const net = await setup(context, page, []);
  net.state.anonymous = false;
  await page.goto("/kitchen/");
  await expect(page.getByText("Not kitchen staff yet")).toBeVisible();
  expect(net.calls.rpc.filter((c) => c.name === "claim_my_invites")).toHaveLength(1);
});

test("S12 a guest on the kitchen sign-in page does not call the claim (no email yet)", async ({ page, context }) => {
  const net = await setup(context, page, [], { guest: true });
  await page.goto("/kitchen/");
  await expect(page.getByTestId("google-signin")).toBeVisible();
  expect(net.calls.rpc.filter((c) => c.name === "claim_my_invites")).toHaveLength(0);
});
