// Story H10d (#193): Your orders (08, 08e) and You (09) of the Ink v3 boards. The network is answered by the test.
import { test, expect, type Page } from "@playwright/test";
import { order, placeAt, setup, scan as axeScan } from "./helpers";

const you = (page: Page) => page.getByRole("button", { name: /^You: / });
const KITCHEN = { id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: "9876543210", pin_codes: ["110016"], open: true, active: true, lat: null, lng: null, opens_at: "00:00:00", closes_at: "23:59:00" };

test("S1 a tap on a slip opens it, a delivered slip (the tracker) has Share feedback and no Order again, no Back to menu (stories 1676, 1658)", async ({ page, context }) => {
  await setup(context, page, [{ ...order("delivered", "2020-01-01T11:00:00Z"), paid_by: "cash" }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "History", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  await expect(page.getByRole("region", { name: "Order, delivered" })).toBeVisible();
  await expect(page.locator(".ui-bottom").getByRole("link", { name: "Share feedback" })).toBeVisible();   // story 2003: a link to the form
  await expect(page.locator(".ui-bottom").getByRole("button", { name: "Back to menu" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Order again/ })).toHaveCount(0);
});

test("S2 You shows the details, and Edit delivery details changes them", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" };
  await page.goto("/customer/");
  await you(page).click();
  await page.getByRole("button", { name: "Edit delivery details" }).click();
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("account")).toContainText("Asha Rao");
});

test("S3 the Look chips pin Night, and Day takes the pin away; no clock chip (#225)", async ({ page, context }) => {
  await page.clock.install({ time: new Date(2026, 9, 24, 23, 0, 0) });   // 23:00: still Day with no pin
  await setup(context, page);
  await page.goto("/customer/");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("day");
  await you(page).click();
  await expect(page.getByRole("button", { name: /By the clock/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Night", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("night");
  expect(await page.evaluate(() => localStorage.getItem("gs-theme"))).toBe("night");
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("night");   // the pin survives a reload
  await you(page).click();
  await page.getByRole("button", { name: "Day", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("day");
  expect(await page.evaluate(() => localStorage.getItem("gs-theme"))).toBeNull();   // Day is the default, not a pin
});

test("S4 with an order open, You shows no strip; the live order is the capsule on the menu (story 1895)", async ({ page, context }) => {
  await setup(context, page, [order("preparing", "2020-01-01T10:02:00Z")]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Back to menu" }).click();   // an open order lands on its tracker first
  await you(page).click();
  await expect(page.getByRole("button", { name: /No\. 0f0f0f0f/ })).toHaveCount(0);   // the tag moved to the menu
  await page.getByRole("button", { name: "Back" }).first().click();
  await page.locator(".ui-capsule").click();
  await expect(page.getByRole("heading", { name: "Your order", exact: true })).toBeVisible();
});

test("S5 Help us improve opens its sheet over You (story 2004; before: Send feedback)", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await you(page).click();
  await page.getByRole("button", { name: /^Help us improve/ }).click();
  await expect(page.getByRole("dialog", { name: "Help us improve" })).toBeVisible();
});

test("S6 Sign out of this phone asks in a sheet first, then wipes what the phone remembers", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });   // seed the pin once by hand, so the reload after the wipe shows what the phone really kept
  await page.goto("/customer/");
  await page.evaluate((p) => { localStorage.setItem("gs-pin", p.pin); localStorage.setItem("gs-place", JSON.stringify(p)); }, placeAt("110016"));   // story 1994: a postal code alone is dropped at load
  await page.reload();
  await you(page).click();
  await page.getByRole("button", { name: "Sign out of this phone" }).click();
  await page.getByRole("button", { name: "Stay signed in" }).click();
  expect(await page.evaluate(() => localStorage.getItem("gs-pin"))).toBe("110016");
  await page.getByRole("button", { name: "Sign out of this phone" }).click();
  await page.getByRole("dialog", { name: "Sign out of this phone?" }).getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible();   // after the reload the phone asks for the pin again
  expect(await page.evaluate(() => localStorage.getItem("gs-pin"))).toBeNull();
});

// Story #666 (copy audit G.1, G.9, G.10; owner 28 Oct): the account carries the orders now, so there is no link to open on another phone and no "No account needed".
test("S7 You has no Use on another phone row and no No account needed line", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await you(page).click();
  await expect(page.getByRole("dialog", { name: "You" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Use on another phone" })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("No account needed");
});

for (const t of ["day", "night"] as const) {
  test(`S8 Your orders and You have no serious contrast or role violation in ${t}`, async ({ page, context }) => {
    await context.addInitScript((v) => localStorage.setItem("gs-theme", v), t);
    const net = await setup(context, page, [order("preparing", "2020-01-01T10:02:00Z")]);
    net.state.kitchens = [KITCHEN];
    await page.goto("/customer/");
    await page.getByRole("button", { name: "Back to menu" }).click();
    await you(page).click();
    await expect(page.getByRole("dialog", { name: "You" })).toBeVisible();
    const scan = () => axeScan(page);
    expect(await scan()).toEqual([]);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "History" }).click();
    await expect(page.getByRole("heading", { name: "History", exact: true })).toBeVisible();
    expect(await scan()).toEqual([]);
  });
}

test("M.1 You shows which build this phone runs", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await you(page).click();
  await expect(page.getByText(/^Build (dev|[0-9a-f]{7})$/)).toBeVisible();   // so the founder can tell an old build from a new one
});
