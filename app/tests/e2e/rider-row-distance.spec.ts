// Story 1744 (owner, 20 Nov 2026): the rider row says the distance only, with no rider name and no minutes, and has one height for every rider.
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { order, setup } from "./helpers";

const SEEN = new Date(2026, 9, 29, 20, 0, 0);
const iso = (ms: number) => new Date(ms).toISOString();
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }];
const row = (page: Page) => page.getByRole("link", { name: /is bringing your order/ });

async function onTheWay(page: Page, context: BrowserContext, name = "Ravi", tracking: object = {}) {
  const net = await setup(context, page, [order("out_for_delivery", "2020-01-01T10:05:00Z")]);
  net.state.riderCard = { name, phone: "9876500000" };
  net.state.tracking = { rider_lat: 28.58, rider_lng: 77.25, eta_lo_min: 8, eta_hi_min: 18, eta_late: false, updated_at: iso(SEEN.getTime()), rider_at: iso(SEEN.getTime() - 20_000), drop_lat: 28.598, drop_lng: 77.25, ...tracking };
  await page.clock.setFixedTime(SEEN);
  await page.goto("/customer/");
  await expect(row(page)).toBeVisible();
  return net;
}

test("AC-1 the card says See him on the map, with no km and no minutes (CR-0089: his name stands on it)", async ({ page, context }) => {
  await onTheWay(page, context);
  await expect(row(page)).toContainText("See him on the map");
  await expect(row(page)).not.toContainText("km");
  await expect(row(page)).not.toContainText("min away");
});

test("AC-1 no position on the order: the same words", async ({ page, context }) => {
  await onTheWay(page, context, "Ravi", { drop_lat: null, drop_lng: null });
  await expect(row(page)).toContainText("See him on the map");
});

test("AC-2 a fresh place says nothing of its age; offline the card says when he was last seen", async ({ page, context }) => {
  await onTheWay(page, context);
  await expect(row(page)).not.toContainText("updated");
  await context.setOffline(true);
  await expect(row(page)).toContainText("Last seen");
});

for (const size of SIZES) {
  test(`AC-3 at ${size.width} by ${size.height} the row has the same height for a 4-letter and a 26-letter name, and the title is one line`, async ({ page, context }) => {
    await page.setViewportSize(size);
    await onTheWay(page, context, "Ravi");
    const short = (await row(page).boundingBox())!;
    await page.unrouteAll({ behavior: "ignoreErrors" });
    const net = await onTheWay(page, context, "Abcdefghijklmnopqrstuvwxyz");
    const long = (await row(page).boundingBox())!;
    expect(long.height).toBe(short.height);
    expect(long.width).toBe(short.width);
    // no position: the title has no name, so a long name changes nothing in the row
    net.state.tracking = { ...net.state.tracking!, drop_lat: null, drop_lng: null };
    await page.reload();
    await expect(row(page)).toContainText("See him on the map");
    expect((await row(page).boundingBox())!.height).toBe(short.height);
  });
}

test("AC-4 the row is still the link to Google Maps with the route", async ({ page, context }) => {
  await onTheWay(page, context);
  const href = new URL((await row(page).getAttribute("href"))!);
  expect(href.origin + href.pathname).toBe("https://www.google.com/maps/dir/");
  expect(href.searchParams.get("origin")).toBe("28.58,77.25");
  await expect(row(page)).toHaveAttribute("target", "_blank");
});
