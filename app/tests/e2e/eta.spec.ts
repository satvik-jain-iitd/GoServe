// Story #1015 (boards E2a, E1b, E1c): the delivery time is the server's. One big number of minutes, no clock time under it (story 1742); "Running late, sorry"; "Working out the time".
// It moves without a reload when the tracking row changes. Never a fixed number the server did not give.
import { test, expect } from "@playwright/test";
import { order, setup } from "./helpers";

const NOW = new Date(2026, 10, 8, 12, 47, 0);   // 12:47 pm on the phone's own clock (inside the kitchen's hours in any time zone)
const row = (lo: number | null, late = false, ago = 0) => ({ rider_lat: null, rider_lng: null, eta_lo_min: lo, eta_hi_min: lo === null ? null : lo + 10, eta_late: late, updated_at: new Date(NOW.getTime() - ago * 1000).toISOString() });

test("S1 cooking: one big number from the server, no clock time under it (story 1742)", async ({ page, context }) => {
  const net = await setup(context, page, [order("preparing", "2020-01-01T10:02:00Z")]);
  net.state.tracking = row(25);
  await page.clock.setFixedTime(NOW);
  await page.goto("/customer/");
  await expect(page.getByText("25 min", { exact: true })).toBeVisible();
  await expect(page.getByText("By 1:12 pm")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("About 20 min");
});

test("S2 a new row over realtime changes the number without a reload", async ({ page, context }) => {
  const net = await setup(context, page, [order("preparing", "2020-01-01T10:02:00Z")]);
  net.state.tracking = row(25);
  await page.clock.setFixedTime(NOW);
  await page.goto("/customer/");
  await expect(page.getByText("25 min", { exact: true })).toBeVisible();
  net.state.tracking = row(12);
  net.push("UPDATE", { order_id: "x", ...net.state.tracking }, "order_tracking");
  await expect(page.getByText("12 min", { exact: true })).toBeVisible({ timeout: 5000 });
  await expect(page.getByText("By 12:59 pm")).toHaveCount(0);
});

test("S3 past the promise the number stays and the line says Waiting on the rider (items 32, 38)", async ({ page, context }) => {
  const net = await setup(context, page, [order("out_for_delivery", "2020-01-01T10:05:00Z")]);
  net.state.tracking = row(8, true);
  await page.clock.setFixedTime(NOW);
  await page.goto("/customer/");
  await expect(page.getByText("Waiting on the rider")).toBeVisible();
  await expect(page.getByText("Running late, sorry")).toHaveCount(0);
  await expect(page.getByText(/^\d+ min$/)).toBeVisible();
});

test("S4 no number from the server yet: working it out, never a fixed 20", async ({ page, context }) => {
  const net = await setup(context, page, [order("placed")]);
  net.state.tracking = row(null);
  await page.goto("/customer/");
  await expect(page.getByText("Working out the time")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("20 min");
});

test("S5 no tracking row at all: working it out", async ({ page, context }) => {
  await setup(context, page, [order("placed")]);
  await page.goto("/customer/");
  await expect(page.getByText("Working out the time")).toBeVisible();
});

test("S6 once the order is cancelled the time line is gone", async ({ page, context }) => {
  const net = await setup(context, page, [order("placed")]);
  net.state.tracking = row(25);
  await page.clock.setFixedTime(NOW);
  await page.goto("/customer/");
  await expect(page.getByText("25 min", { exact: true })).toBeVisible();
  net.push("UPDATE", order("cancelled", "2020-01-01T10:01:00Z"));
  await expect(page.locator(".ui-stamp")).toHaveText("Cancelled", { timeout: 5000 });   // story 1745: the cancelled sentence is gone; the slip and its stamp say it
  await expect(page.getByText("25 min", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Working out the time")).toHaveCount(0);
});

test("item 38 rule 28/23: the waiting line has a pause mark and weight 600; On time has none; both keep one height", async ({ page, context }) => {
  const heights: number[] = [];
  for (const late of [false, true]) {
    const net = await setup(context, page, [order("out_for_delivery", "2020-01-01T10:05:00Z")]);
    net.state.tracking = row(8, late);
    await page.clock.setFixedTime(NOW);
    await page.goto("/customer/");
    const line = page.locator(".ui-eta-line");
    await expect(line).toHaveText(late ? "Waiting on the rider" : "On time");
    await expect(line.locator("svg")).toHaveCount(late ? 1 : 0);
    expect(await line.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(late ? "600" : "400");
    heights.push((await line.boundingBox())!.height);
  }
  expect(heights[0]).toBe(heights[1]);
});
