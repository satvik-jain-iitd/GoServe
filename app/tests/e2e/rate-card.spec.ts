// Story #1680 (epic #2002, owner 7 Dec 2026, frames fbv1 1 and 2): a delivered order's page has the "How was it?" card, Food and Rider, five stars each.
// A tap saves at once through rate_my_order_v1; "Saved ✓" shows in the card's head; nothing else moves. Story #1681: the same card from History.
import { test, expect, type Page } from "@playwright/test";
import { ID, order, setup } from "./helpers";

const card = (page: Page) => page.getByRole("region", { name: "How was it?" });
const row = (page: Page, name: "Food" | "Rider") => card(page).getByRole("group", { name });
const star = (page: Page, name: "Food" | "Rider", n: number) => row(page, name).getByRole("button", { name: `${n} of 5` });
const pressed = (page: Page, name: "Food" | "Rider") => row(page, name).locator("button[aria-pressed='true']");
const delivered = () => ({ ...order("delivered", "2020-01-01T11:00:00Z"), paid_by: "cash" });

async function live(context: Parameters<typeof setup>[0], page: Page, status = "delivered") {   // a delivered or cancelled order opens from History; a live one opens the tracker
  if (status === "delivered" || status === "cancelled") return open(context, page, status === "delivered" ? delivered() : { ...order("cancelled", "2020-01-01T11:00:00Z"), cancelled_by: "customer" });
  const net = await setup(context, page, [order(status)]);
  await page.goto("/customer/");
  return net;
}
async function open(context: Parameters<typeof setup>[0], page: Page, o: object, rating?: object) {
  const net = await setup(context, page, [o]);
  net.state.supportPhone = "9000000000";
  if (rating) net.state.rating = rating;
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByRole("heading", { name: "Your order", exact: true })).toBeVisible();
  return net;
}
const fromHistory = (context: Parameters<typeof setup>[0], page: Page, rating: object) => open(context, page, delivered(), rating);

test("AC-1 a delivered order shows the card: Food and Rider, five named stars each, nothing picked", async ({ page, context }) => {
  await live(context, page);
  await expect(card(page)).toBeVisible();
  for (const r of ["Food", "Rider"] as const) {
    await expect(row(page, r).getByRole("button")).toHaveCount(5);
    await expect(pressed(page, r)).toHaveCount(0);
  }
  const box = await star(page, "Food", 3).boundingBox();
  expect([Math.round(box!.width), Math.round(box!.height)]).toEqual([40, 44]);   // the frame's target
});

test("AC-2 a tap on star 4 fills 1 to 4 and saves that score at once; Saved shows in the head", async ({ page, context }) => {
  const net = await live(context, page);
  await star(page, "Food", 4).click();
  await expect(pressed(page, "Food")).toHaveCount(4);
  await expect(card(page).getByRole("status")).toHaveText("Saved ✓");
  expect(net.calls.rpc.filter((c) => c.name === "rate_my_order_v1").map((c) => c.body)).toEqual([{ p_order: ID, p_field: "food", p_score: 4 }]);
});

test("AC-4 a tap on another star changes the rating", async ({ page, context }) => {
  const net = await live(context, page);
  await star(page, "Rider", 2).click();
  await expect(card(page).getByRole("status")).toHaveText("Saved ✓");
  await star(page, "Rider", 5).click();
  await expect(pressed(page, "Rider")).toHaveCount(5);
  await expect.poll(() => net.calls.rpc.filter((c) => c.name === "rate_my_order_v1").map((c) => c.body.p_score)).toEqual([2, 5]);
});

test("AC-3 and story 1681: opened from History, the saved stars show filled", async ({ page, context }) => {
  await fromHistory(context, page, { food: 3, rider: 5, has_rider: true });
  await expect(pressed(page, "Food")).toHaveCount(3);
  await expect(pressed(page, "Rider")).toHaveCount(5);
});

test("AC-5 a failed save puts the stars back and says so, with the way out", async ({ page, context }) => {
  const net = await live(context, page);
  net.state.rateDown = true;
  await star(page, "Food", 5).click();
  await expect(card(page).getByRole("status")).toHaveText("Not saved");
  await expect(card(page)).toContainText("Could not save. Tap a star again.");
  await expect(pressed(page, "Food")).toHaveCount(0);
});

test("the saved stars do not load: the head says so, and a tap still saves", async ({ page, context }) => {
  const net = await setup(context, page, [delivered()]);
  net.state.ratingDown = true;
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(card(page).getByRole("status")).toHaveText("Not loaded");
  await star(page, "Food", 4).click();
  await expect(card(page).getByRole("status")).toHaveText("Saved ✓");
});

test("the read fails on an order with no rider: the page's own order says so, the Food row only", async ({ page, context }) => {
  const net = await setup(context, page, [{ ...delivered(), rider_id: null }]);
  net.state.ratingDown = true;
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(card(page).getByRole("status")).toHaveText("Not loaded");
  await expect(row(page, "Rider")).toHaveCount(0);
});

test("the read fails on an order a rider brought: both rows", async ({ page, context }) => {
  const net = await setup(context, page, [{ ...delivered(), rider_id: "r-1" }]);
  net.state.ratingDown = true;
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(card(page).getByRole("status")).toHaveText("Not loaded");
  await expect(row(page, "Rider")).toBeVisible();
});

test("an order with no rider shows the Food row only", async ({ page, context }) => {
  await fromHistory(context, page, { food: null, rider: null, has_rider: false });
  await expect(row(page, "Food")).toBeVisible();
  await expect(row(page, "Rider")).toHaveCount(0);
});

for (const status of ["out_for_delivery", "cancelled"]) {
  test(`AC-1 a ${status} order shows no card`, async ({ page, context }) => {
    await live(context, page, status);
    await expect(page.locator(".ui-head h1")).toBeVisible();
    await expect(card(page)).toHaveCount(0);
  });
}

test("the order turns delivered while the page is open: the card shows with no reload", async ({ page, context }) => {
  const net = await live(context, page, "out_for_delivery");
  await expect(card(page)).toHaveCount(0);
  net.push("UPDATE", delivered());
  await expect(card(page)).toBeVisible();
});

test("rule 23: Saved takes a place kept for it; the card does not grow or move after a tap", async ({ page, context }) => {
  await live(context, page);
  const before = await card(page).boundingBox();
  await star(page, "Food", 4).click();
  await expect(card(page).getByRole("status")).toHaveText("Saved ✓");
  expect(await card(page).boundingBox()).toEqual(before);
});

// AC-6 (owner, 7 Dec 2026, option A): 390x844 fits with no scroll; on a short phone the page scrolls, the foot stays fixed with both buttons,
// and the last star row scrolls fully into view above the foot.
for (const hasRider of [true, false]) {
  test(`AC-6 at 390 by 844, ${hasRider ? "with" : "without"} the Rider row: no scroll, Share feedback last in the foot`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fromHistory(context, page, { food: null, rider: null, has_rider: hasRider });
    await expect(card(page)).toBeVisible();
    const scrolls = await page.evaluate(() => [document.documentElement.scrollHeight <= innerHeight, [...document.querySelectorAll(".ui-scroll")].every((e) => e.scrollHeight <= e.clientHeight)]);
    expect(scrolls).toEqual([true, true]);
    expect((await page.locator(".ui-bottom").locator("a, button").allTextContents()).slice(-2)).toEqual(["Call support", "Share feedback"]);
  });
  test(`AC-6 at 360 by 640, ${hasRider ? "with" : "without"} the Rider row: the page scrolls, the foot stays, the last row shows whole above it`, async ({ page, context }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await fromHistory(context, page, { food: null, rider: null, has_rider: hasRider });
    await expect(card(page)).toBeVisible();
    const foot = page.locator(".ui-bottom");
    const before = await foot.boundingBox();
    await page.locator(".ui-scroll").evaluate((e) => e.scrollTo(0, e.scrollHeight));
    expect(await foot.boundingBox()).toEqual(before);
    const last = await row(page, hasRider ? "Rider" : "Food").boundingBox();
    expect(last!.y + last!.height).toBeLessThanOrEqual(before!.y);
    expect((await foot.locator("a, button").allTextContents()).slice(-2)).toEqual(["Call support", "Share feedback"]);
  });
}
