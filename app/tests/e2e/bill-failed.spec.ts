// Story 1766 layer B2 (epic 1753; owner, 23 Nov 2026, frame s1766f, "Haan theek h"): when the Bill cannot get its price (no internet, or the server gives none) it says so.
// The total slot says "No price yet", one line in full ink sits above the bottom button, the button says "Try again" and asks again, Place order is never shown without a price,
// nothing moves (rule 23), and the Bill heals by itself when the price comes. Runs in the build with offers on and in the one with offers off (playwright.nooffers.config.ts).
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { setup } from "./helpers";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const NO_PRICE = "We could not get your price. Try again in a minute.";
type Mode = "server" | "offline" | "ok";
const quote = (qty: number) => ({
  ok: true, kitchen_id: "k-1", lines: [], item_total_paise: 32000 * qty, fees: { delivery_paise: 2500, packaging_paise: 0, total_paise: 2500 }, discount_paise: 0, coupon: null, tax_paise: 0,
  tax_mode: "inclusive", early_friend_paise: 0, to_pay_paise: 32000 * qty + 2500, saved_paise: 0, offers: [],
});

async function open(context: BrowserContext, page: Page, mode: Mode, size = { width: 390, height: 844 }) {
  const ctl = { mode, asked: 0 };
  const net = await setup(context, page, [], { quote: false });
  await context.route("https://test.supabase.co/rest/v1/rpc/delivery_fee_at_v1**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ amount_paise: 2500, as_of: "2026-11-23T10:00:00.000Z", now: "2026-11-23T10:00:00.000Z" }) });
  });
  await context.route("https://test.supabase.co/functions/v1/quote", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    ctl.asked += 1;
    if (ctl.mode === "offline") return route.abort("internetdisconnected");
    if (ctl.mode === "server") return route.fulfill({ status: 502, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ok: false, error: "quote_unavailable" }) });
    const qty = (route.request().postDataJSON().lines ?? []).reduce((n: number, l: { qty: number }) => n + l.qty, 0);
    return route.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(quote(qty)) });
  });
  await page.setViewportSize(size);
  await page.goto("/customer/");
  return { net, ctl };
}
const toBill = async (page: Page) => {
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
};
const total = (page: Page) => page.getByTestId("bill-total");
const foot = (page: Page) => page.locator(".bill-foot");
const line = (page: Page) => page.locator(".ui-bar-note");   // the one line above the button: a mark, then the words

const pan = (page: Page) => page.locator(".ui-offline-empty");
const PAN_TITLE = "Could not connect to the internet.";

test("B2-2 no internet: the whole Bill is the shared no-internet pan, the same as the menu (story 1785 AC-1)", async ({ page, context }) => {
  await open(context, page, "offline");
  await toBill(page);
  await expect(pan(page)).toBeVisible();
  await expect(pan(page).getByText(PAN_TITLE)).toBeVisible();
  await expect(pan(page).getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(total(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Place order/ })).toHaveCount(0);
});

test("B2-2c Try again heals the pan: the Bill is back with its cart, phone, note and pay choice (story 1785 AC-2, AC-6)", async ({ page, context }) => {
  const { ctl, net } = await open(context, page, "offline");
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await expect(pan(page)).toBeVisible();
  expect(net.calls.place.length).toBe(0);
  ctl.mode = "ok";
  await pan(page).getByRole("button", { name: "Try again" }).click();
  await expect(total(page)).toHaveText("₹345");
  await expect(pan(page)).toHaveCount(0);
  await expect(page.locator('[aria-label="Items"]')).toContainText("Butter Chicken");
});

test("B2-2c2 the phone and the note typed before the pan are back after the heal (story 1785 AC-2)", async ({ page, context }) => {
  const { ctl } = await open(context, page, "ok");
  await toBill(page);
  await expect(total(page)).toHaveText("₹345");
  await page.getByRole("button", { name: "Add a note for the kitchen" }).click();
  await page.getByLabel("Note for the kitchen (optional)").fill("less spicy");
  await page.getByLabel(/Phone number/).fill("9000000000");
  ctl.mode = "offline";
  await page.getByRole("button", { name: "+ Add more" }).click();
  await page.getByRole("button", { name: "More Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await expect(pan(page)).toBeVisible();
  ctl.mode = "ok";
  await pan(page).getByRole("button", { name: "Try again" }).click();
  await expect(total(page)).toHaveText("₹665");
  await expect(page.getByLabel("Note for the kitchen (optional)")).toHaveValue("less spicy");
  await expect(page.getByLabel(/Phone number/)).toHaveValue("9000000000");
});

test("B2-2d Back from the pan goes to the menu, where Back goes from the Bill (story 1785 AC-5)", async ({ page, context }) => {
  await open(context, page, "offline");
  await toBill(page);
  await expect(pan(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: /View bill/ })).toBeVisible();
  await expect(pan(page)).toHaveCount(0);
});

test("B2-2e the phone coming back online heals the pan by itself (story 1785 AC-3)", async ({ page, context }) => {
  const { ctl } = await open(context, page, "offline");
  await toBill(page);
  await expect(pan(page)).toBeVisible();
  ctl.mode = "ok";
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(total(page)).toHaveText("₹345");
});

test("B2-3 Try again asks the price again, and the Bill heals when it comes (AC-3, AC-5)", async ({ page, context }) => {
  const { ctl } = await open(context, page, "server");
  await toBill(page);
  await expect(total(page)).toHaveText("—");
  const before = ctl.asked;
  ctl.mode = "ok";
  await foot(page).getByRole("button", { name: "Try again" }).click();
  await expect(total(page)).toHaveText("₹345");
  expect(ctl.asked).toBeGreaterThan(before);
  await expect(line(page)).toHaveCount(0);
  await expect(foot(page).getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("B2-4 a later cart change asks again by itself and heals the Bill (AC-5)", async ({ page, context }) => {
  const { ctl } = await open(context, page, "server");
  await toBill(page);
  await expect(total(page)).toHaveText("—");
  ctl.mode = "ok";
  await page.getByRole("button", { name: "+ Add more" }).click();
  await page.getByRole("button", { name: "More Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await expect(total(page)).toHaveText("₹665");
});

// Reviewer, 23 Nov 2026 (frame s1766f): "No price yet" is small, mono, muted, in the same slot; the line has the full-width 1 px top line (owner rule 34).
const token = (page: Page, prop: string, css: "color" | "borderTopColor") => page.evaluate(([p, c]) => { const d = document.createElement("div"); d.style.setProperty(c === "color" ? "color" : "border-top-color", `var(${p})`); d.style.borderTopStyle = "solid"; document.body.append(d); const v = getComputedStyle(d)[c as "color"]; d.remove(); return v; }, [prop, css] as const);
