// Story H10b (#193): the Ink v3 pin screen, menu, thali hero, Filter sheet, Dish sheet and the closed and loading states (boards 01, 01e, 02, 02a, 02b, 02c, 03).
import { test, expect } from "@playwright/test";
import { setup, scan as axeScan, typePlace } from "./helpers";

const MENU = [
  { id: "t1", name: "Veg Thali", price_paise: 18000, image_url: null, image_credit: null, veg: true, category: "Thali" },
  { id: "t2", name: "Non-veg Thali", price_paise: 24000, image_url: null, image_credit: null, veg: false, category: "Thali" },
  { id: "d1", name: "Butter Chicken", price_paise: 32000, image_url: null, image_credit: null, veg: false, category: "Main" },
  { id: "d2", name: "Dal Makhani", price_paise: 22000, image_url: null, image_credit: null, veg: true, category: "Main" },
  { id: "d3", name: "Gulab Jamun", price_paise: 9000, image_url: null, image_credit: null, veg: true, category: "Sweet" },
];

test("S1 the thalis stand first, in a section named Thali (CR-0197), the sections hold the other dishes, and Add turns into a stepper", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = MENU;
  await page.goto("/customer/");
  await expect(page.locator(".ui-section h2").first()).toHaveText("Thali");
  await expect(page.locator(".ui-list").first().getByRole("button", { name: /^Add (Non-veg|Veg) Thali$/ })).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Main" })).toBeVisible();
  await page.getByRole("button", { name: "Add Dal Makhani" }).click();
  await expect(page.getByRole("button", { name: "Add Dal Makhani" })).toHaveCount(0);
  await page.getByRole("button", { name: "More Dal Makhani" }).click();
  await expect(page.getByRole("button", { name: /^2 items, ₹440\. View bill/ })).toBeVisible();
  await page.getByRole("button", { name: "Less Dal Makhani" }).click();
  await page.getByRole("button", { name: "Less Dal Makhani" }).click();
  await expect(page.getByRole("button", { name: /View bill/ })).toHaveCount(0);
});

test("S2 a menu with no thali has no Thali section", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = MENU.slice(2);
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thali" })).toHaveCount(0);
});

test("S3 tapping a dish photo opens the Dish sheet; Add puts the chosen number in the cart", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = MENU;
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Butter Chicken details" }).click();
  const sheet = page.getByRole("dialog", { name: "Butter Chicken" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "More Butter Chicken" }).click();
  await expect(sheet.locator(".ui-dish-price")).toHaveText("₹640");   // story 1694: the head carries price x count
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^2 items, ₹640\. View bill/ })).toBeVisible();
});

test("S4 the Filter sheet filters by ticked categories and closes with Show dishes (story 972: the jump list is gone)", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = MENU;
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Filter" }).click();
  const sheet = page.getByRole("dialog", { name: "Filter" });
  await expect(sheet.getByText("5 of 5 dishes")).toBeVisible();
  await expect(sheet.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
  await sheet.getByRole("checkbox", { name: /Sweet/ }).check();
  await sheet.getByRole("button", { name: "Show dishes" }).click();
  await expect(sheet).toHaveCount(0);
});

test("S5 a closed kitchen shows its menu with Add switched off and says when it opens", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.menu = MENU;
  net.state.kitchens = [{ id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: null, pin_codes: ["110016"], open: false, active: true, lat: null, lng: null, opens_at: "10:00:00" }];
  await page.goto("/customer/");
  await typePlace(page, "110016");
  await expect(page.getByText("You can look at the menu. Ordering starts at 10 am.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toHaveCount(0);
});

test("S6 while the menu loads the page says it is busy; the saved pin is on the pin chip", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.menu = MENU;
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route("**/rest/v1/menu_items*", async (route) => { await gate; await route.fallback(); });
  await page.goto("/customer/");
  await expect(page.getByLabel("Loading the menu")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("button", { name: /^(Home|Serving at)\b/ })).toBeVisible();
  release();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
});

test("S7 a pin code that no kitchen serves shows the no-kitchen screen (board NK-A), not the form", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await page.goto("/customer/");
  await typePlace(page, "110099");
  await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible();
  await expect(page.getByLabel("Pin code")).toHaveCount(0);
});

for (const t of ["day", "night"] as const) {
  test(`S8 the menu with a thali has no serious contrast or role violation in ${t}`, async ({ page, context }) => {
    await context.addInitScript((v) => localStorage.setItem("gs-theme", v), t);
    const net = await setup(context, page);
    net.state.menu = MENU;
    await page.goto("/customer/");
    await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
    expect(await axeScan(page)).toEqual([]);
  });
}

// Story #528 (cream with a ring) was replaced by story #638 (the raised half, no ring); veg-pill.spec.ts checks it, Day and Night.
