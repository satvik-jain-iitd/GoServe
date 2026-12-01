// Story 1895 (board G2, owner 1 Dec 2026): a live order is a glass capsule on the menu above the tabs; the tag leaves the You screen. Words and choice of order: tests/unit/capsule.test.ts.
import { test, expect, type Page } from "@playwright/test";
import { order, setup } from "./helpers";

const MENU = [{ id: "d1", name: "Butter Chicken", price_paise: 32000, image_url: null, image_credit: null, veg: false, category: "Main" }];
const NOW = () => new Date().toISOString();
const toMenu = async (page: Page) => { await page.goto("/customer/"); await page.getByRole("button", { name: "Back to menu" }).first().click(); await expect(page.getByText("Butter Chicken").first()).toBeVisible(); };
const capsule = (page: Page) => page.locator(".ui-capsule");
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("S1 a live order shows on the menu with the words and the minutes of the order screen, and a tap opens it", async ({ page, context }) => {
  const net = await setup(context, page, [order("preparing", NOW(), NOW())]);
  net.state.menu = MENU; net.state.tracking = { updated_at: NOW(), eta_lo_min: 20, eta_late: false, eta_floor_min: null } as never;
  await toMenu(page);
  await expect(capsule(page)).toContainText("Cooking now");
  await expect(capsule(page)).toContainText(/\d+ min/);
  await expect(capsule(page)).toHaveAttribute("aria-label", /Cooking now\. \d+ min\. Open the order/);
  const c = await box(page, ".ui-capsule"); const tabs = await box(page, ".ui-tabs");
  expect(Math.abs(tabs.y - (c.y + c.height) - 12)).toBeLessThanOrEqual(2);   // 12 px above the tabs
  expect(c.height).toBeGreaterThanOrEqual(44);                                // the tap target
  await capsule(page).click();
  await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();
});

test("S2 the capsule follows the order with no reload", async ({ page, context }) => {
  const net = await setup(context, page, [order("preparing", NOW(), NOW())]);
  net.state.menu = MENU;
  await toMenu(page);
  await expect(capsule(page)).toContainText("Cooking now");
  net.push("UPDATE", { ...order("out_for_delivery", NOW(), NOW()) });
  await expect(capsule(page)).toContainText("On the way");
});

test("S3 the capsule never covers the cart bar: it sits 12 px above View bill", async ({ page, context }) => {
  const net = await setup(context, page, [order("ready", NOW(), NOW())]);
  net.state.menu = MENU;
  await toMenu(page);
  await page.getByRole("button", { name: /^Add/ }).first().click();
  const bar = await box(page, ".ui-sticky .ui-btn.bar"); const c = await box(page, ".ui-capsule");
  expect(c.y + c.height).toBeLessThanOrEqual(bar.y - 8);
});

test("S4 no order, no capsule: a delivered order shows none", async ({ page, context }) => {
  const net = await setup(context, page, [order("delivered", NOW(), NOW())]);
  net.state.menu = MENU;
  await page.goto("/customer/");
  await expect(page.getByText("Butter Chicken").first()).toBeVisible();
  await expect(capsule(page)).toHaveCount(0);
});

test("S5 a declined order is told once: the capsule says Order not taken, and after the order is opened it is gone", async ({ page, context }) => {
  const net = await setup(context, page, [{ ...order("cancelled", NOW(), NOW()), cancelled_by: "kitchen", cancel_reason: "Out of dal" }]);
  net.state.menu = MENU;
  await page.goto("/customer/");
  await expect(capsule(page)).toContainText("Order not taken");
  await expect(capsule(page)).toContainText("Tap to see why");
  await capsule(page).click();
  await page.getByRole("button", { name: "Back to menu" }).first().click();
  await expect(page.getByText("Butter Chicken").first()).toBeVisible();
  await expect(capsule(page)).toHaveCount(0);
});

test("S6 the You screen has no order tag", async ({ page, context }) => {
  const net = await setup(context, page, [order("preparing", NOW(), NOW())]);
  net.state.menu = MENU;
  await toMenu(page);
  await page.getByRole("button", { name: /profile|you/i }).first().click();
  await expect(page.locator("h1", { hasText: "You" })).toBeVisible();
  await expect(page.locator(".ui-live")).toHaveCount(0);
});

test("S7 the menu does not move when the capsule comes", async ({ page, context }) => {
  const net = await setup(context, page, []);
  net.state.menu = MENU;
  await page.goto("/customer/");
  await expect(page.getByText("Butter Chicken").first()).toBeVisible();
  const before = await box(page, ".ui-tabs"); const dish = await page.getByText("Butter Chicken").first().boundingBox();
  net.state.orders = [order("preparing", NOW(), NOW())];
  net.push("INSERT", order("preparing", NOW(), NOW()));
  await expect(capsule(page)).toBeVisible();
  expect(await box(page, ".ui-tabs")).toEqual(before);
  expect(await page.getByText("Butter Chicken").first().boundingBox()).toEqual(dish);
});
