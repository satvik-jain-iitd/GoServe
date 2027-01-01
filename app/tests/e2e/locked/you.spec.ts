// Stage 4 of the locked design: History, You, Your data and their sheets (CUSTOMER-028 to 033).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { NINE } from "../screensSteps";
import { order } from "../helpers";
import { locked, type Options } from "./locked";
import { menu12 } from "./menu12";
import { phoneOf } from "./moment";

const ITEMS = [{ menu_item_id: "d0", name: "Veg thali", qty: 1, price_paise: 12500 }, { menu_item_id: "d1", name: "Rajma chawal", qty: 2, price_paise: 11000 }];
const iso = (ms: number) => new Date(NINE.getTime() + ms).toISOString(), DAY = 86_400_000, id = (n: number) => `0a1a0a1a-1111-4222-8333-44444444444${n}`;
const past = (n: number, d: number, items: object[], t: number, st = "delivered") => ({ ...order(st, iso(-d * DAY), iso(-d * DAY - 2_400_000)), id: id(n), items, total_paise: t });
const TOP = /box extra: 0,101 (412|360)×64/;   // the lower half of the coloured top: the drawing painted it with a pseudo element, which cannot be measured; the picture shows it
async function open(context: BrowserContext, page: Page, name: string, o: { orders?: object[]; known?: boolean; ratings?: object; google?: boolean } = {}) {
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}, o.orders ?? []);
  if (o.known ?? true) net.state.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" } as never;
  net.state.ratings = o.ratings ?? {};
  net.state.googleLogin = o.google ?? false;
  await phoneOf(context, page, name); await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0); await expect(page.getByRole("button", { name: "Add Rajma chawal" })).toBeVisible();
  return net;
}
// Story 2052. A headless browser says "denied". The drawings show a phone that was not asked yet: these tests say so, before the app starts, and check it.
const permission = (context: BrowserContext, value: "default" | "denied") => context.addInitScript((v) => { Object.defineProperty(Notification, "permission", { get: () => v, configurable: true }); }, value);
const says = async (page: Page, value: string) => expect(await page.evaluate(() => Notification.permission)).toBe(value);
const still = async (page: Page) => { await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(600); };
const you = async (page: Page) => { await page.getByRole("button", { name: /^You/ }).click(); await expect(page.getByRole("dialog", { name: "You" })).toBeVisible(); await still(page); };
// CR-0189 came after the drawings of You: "You gets one row, Contact and complaints". The row must stand there, under Your data; without it the page must be the drawing, to the pixel.
const oneRowMore = async (page: Page) => {
  const row = page.getByRole("button", { name: /^Contact and complaints/ });
  await expect(row).toBeVisible();
  expect(await row.evaluate((e) => e.parentElement!.lastElementChild === e)).toBe(true);
  await row.evaluate((e) => { (e as HTMLElement).style.display = "none"; }); await page.waitForTimeout(150);
};
const onSheet = async (page: Page, name: string, o: Options = {}) => { await still(page); const below = Math.round((await page.locator(".ui-sheet").boundingBox())!.y) - 6; await locked(page, name, { below, ...o }); };

for (const v of ["d", "n"]) test(`zp-028-${v}: the past orders, their stars, and the way to give them`, async ({ context, page }) => {
  await open(context, page, `zp-028-${v}`, { orders: [past(1, 1, ITEMS, 34500), past(2, 3, [ITEMS[1]], 22000), past(3, 6, [ITEMS[0]], 12500, "cancelled"), past(4, 9, [ITEMS[0]], 12500)], ratings: { [id(1)]: { food: null, rider: null, has_rider: true }, [id(2)]: { food: 4, rider: 5, has_rider: true } } });
  await page.getByRole("button", { name: "History" }).click(); await expect(page.getByText("Rate this order")).toBeVisible(); await still(page); await locked(page, `zp-028-${v}`);
});
for (const v of ["d", "n"]) test(`mm-028b-${v}: no orders yet`, async ({ context, page }) => { await open(context, page, `mm-028b-${v}`); await page.getByRole("button", { name: "History" }).click(); await still(page); await locked(page, `mm-028b-${v}`); });
for (const v of ["d", "n", "s"]) test(`ai-c-you-${v}: You`, async ({ context, page }) => { await permission(context, "default"); await open(context, page, `ai-c-you-${v}`); await you(page); await says(page, "default"); await oneRowMore(page); await locked(page, `ai-c-you-${v}`, { known: [TOP] }); });
// CR-0189: Contact and complaints, from You. The drawing has the phone's own bar at the top; its arrow is painted, the app's goes back.
for (const v of ["d", "n"]) test(`ph-c-help-${v}: Contact and complaints`, async ({ context, page }) => {
  await open(context, page, `ph-c-help-${v}`); await you(page);
  await page.getByRole("button", { name: /Contact and complaints/ }).click(); await expect(page.getByRole("heading", { name: "Contact and complaints" })).toBeVisible(); await still(page);
  await locked(page, `ph-c-help-${v}`, { known: [/7:40/, /button extra: “(Back|Write to us|National Consumer Helpline)/, /icon missing: 3\d\d,1\d (16×16|27×13)/, /box missing: 150,902 112×4/, /box extra: 0,0 412×130/] });   // the phone's bars; the coloured top under the head (a pseudo element in the drawing); painted rows that are links in the app
});
for (const v of ["d", "n"]) test(`mm-029a-${v}: You, nothing saved yet`, async ({ context, page }) => { await permission(context, "default"); await open(context, page, `mm-029a-${v}`, { known: false, google: true }); await you(page); await says(page, "default"); await oneRowMore(page); await locked(page, `mm-029a-${v}`, { known: [TOP] }); });
for (const v of ["d", "n", "s"]) test(`ai-c-data-${v}: Your data`, async ({ context, page }) => { await open(context, page, `ai-c-data-${v}`); await you(page); await page.getByRole("button", { name: /^Your data/ }).click(); await expect(page.getByRole("switch", { name: /Learn from/ })).toBeChecked(); await still(page); await locked(page, `ai-c-data-${v}`, { known: [TOP] }); });
test("ai-c-dataoff-d: Learn from my orders is off", async ({ context, page }) => {
  const net = await open(context, page, "ai-c-dataoff-d"); await you(page); await page.getByRole("button", { name: /^Your data/ }).click(); await page.getByRole("switch", { name: /Learn from/ }).click(); await expect(page.getByText("Off. Your orders are left out from today.")).toBeVisible();
  expect(net.state.consents).toEqual([{ p_purpose: "P4", p_given: false, p_notice_version: "your-data@1" }]); await still(page); await locked(page, "ai-c-dataoff-d", { known: [TOP] });
});
const BEFORE = [TOP, /“Your data”|“What we keep, and your choices\.”|“›” at|box (missing|extra): 20,727|button extra: “(Your data|Help us)|words moved: “(Help us improve|Tell us)/];   // drawn a day before the row Your data came into its card
test("zp-030-d: You, the details are open", async ({ context, page }) => { await permission(context, "default"); await open(context, page, "zp-030-d"); await you(page); await says(page, "default"); await page.getByRole("button", { name: "Edit delivery details" }).click(); await still(page); await locked(page, "zp-030-d", { known: BEFORE }); });
test("2052: a blocked phone still sees that alerts are blocked, and the switch is locked", async ({ context, page }) => {
  await permission(context, "denied"); await open(context, page, "ai-c-you-d"); await you(page); await says(page, "denied");
  await expect(page.getByText("Blocked for GoServe. Allow notifications for GoServe in settings, then come back.")).toBeVisible();
  await expect(page.getByRole("switch", { name: /Order alerts/ })).toBeDisabled();
});
test("zp-031-d: Sign out of this phone?", async ({ context, page }) => { await open(context, page, "zp-031-d"); await you(page); await page.getByRole("button", { name: "Sign out of this phone" }).click(); await onSheet(page, "zp-031-d"); });
test("zp-032-d: Delete your account?", async ({ context, page }) => { await open(context, page, "zp-032-d"); await you(page); await page.getByRole("button", { name: "Delete my account" }).click(); await onSheet(page, "zp-032-d"); });
test("zp-033-d: Help us improve", async ({ context, page }) => { await open(context, page, "zp-033-d"); await you(page); await page.getByRole("button", { name: /Help us improve/ }).click(); await onSheet(page, "zp-033-d"); });
for (const v of ["d", "n"]) test(`nt-032-you-${v}: You, with alerts on: Ask me how it was`, async ({ context, page }) => {
  await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => "granted" }); });
  const net = await open(context, page, `nt-032-you-${v}`); net.state.answers.notice_choices_v1 = { how: true, dishes: [], open: [] };
  await you(page); await expect(page.getByRole("switch", { name: "Ask me how it was" })).toBeChecked(); await locked(page, `nt-032-you-${v}`, { above: 612, known: [TOP] });   // the drawing is older than the row Your data; what stands under it is held by ai-c-you
});
