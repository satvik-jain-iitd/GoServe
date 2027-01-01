// The admin pages on the smallest phone with the longest names: run in Chrome's engine (admin-day.spec.ts) and in the iPhone's (admin-fits.webkit.spec.ts).
import { expect, test, type Page } from "@playwright/test";
import { admin, DAY, KITCHENS, PEOPLE, SAID, STARS } from "./adminCity";
import { SESSION } from "./helpers";

const tab = (page: Page, n: string) => page.locator(".ui-tabs").getByRole("button", { name: n }).click(), tap = (page: Page, n: string | RegExp) => page.getByRole("button", { name: n }).first().click(), see = (page: Page, t: string | RegExp) => expect(page.getByText(t).first()).toBeVisible();
export function nothingWider() {
test("nothing is wider than a 320 px phone, with the longest names", async ({ context, page }) => {
  await page.setViewportSize({ width: 320, height: 568 }); const long = "Shri Annapurna Bhojanalaya and Sweets of Sarojini Nagar";
  await admin(context, page, { one: { ...SAID(), name: "Venkatanarasimharajuvaripeta Lakshmi", kitchen: { ...SAID().kitchen, name: long } }, change: (x) => { x.state.kitchens = KITCHENS.map((k) => ({ ...k, name: long })); x.state.answers.admin_orders_v1 = { ...DAY, needs: [{ ...STARS, name: "Venkatanarasimharajuvaripeta", kitchen: long }], orders: DAY.orders.map((o) => ({ ...o, name: "Venkatanarasimharajuvaripeta Lakshmi", kitchen: long })) }; x.state.people = PEOPLE.map((p) => ({ ...p, email: p.user_id === SESSION ? p.email : `averyverylongaddressindeed.${p.user_id}@somecompany.example.com` })); } });
  const fits = async (t: string) => { await page.waitForTimeout(250); expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main.frame, .ui-scroll, .ui-sheet, .ks-foot, .ks-top")].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className)), t).toEqual([]); };
  await see(page, "Needs you"); await fits("orders"); await tap(page, /^2 stars/); await fits("order"); await page.goBack(); await tab(page, "City"); await fits("city"); await tap(page, /^Shri/); await fits("kitchen"); await tap(page, /^Details/); await fits("details"); expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".af-in > input")].map((e) => Math.round(e.getBoundingClientRect().height)).filter((h) => h !== 52)), "every field is 52 px, the time ones too").toEqual([]); await page.goBack(); await tap(page, /^Place/); await fits("place"); await page.goBack(); await page.goBack(); await tab(page, "Numbers"); await fits("numbers"); await tab(page, "Settings"); await fits("settings"); await tap(page, /^Rider app/); await fits("rider app"); await page.goBack(); await tap(page, /^Payment/); await fits("payment");
});
}
