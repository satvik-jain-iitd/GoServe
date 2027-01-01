// Stage 2 of the locked design: alerts, the place, finding the kitchen, not here yet, the letter, no internet (CUSTOMER-007, 008, 011, 012, 016).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { phoneAt, setup, typePlace } from "../helpers";
import { locked } from "./locked";
import { phoneOf } from "./moment";

const RIDER = /icon (moved|missing|extra|colour)|photo extra/;   // the rider and his road are one drawing on the board and two parts in the app; looked at by eye
async function first(context: BrowserContext, page: Page, name: string, alerts = false) {
  const net = await setup(context, page, [], { pin: null, alerts });
  await phoneOf(context, page, name);
  return net;
}
const still = async (page: Page) => { await expect(page.locator(".ui-start, .ui-open")).toHaveCount(0); await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>("img")].every((i) => i.complete && i.naturalWidth > 0)); await page.waitForTimeout(1300); };
const upTo = (name: string) => ({ above: name.includes("360") ? 640 : 915 });

for (const name of ["v3-007-d", "v3-007-360"]) test(`${name}: order alerts`, async ({ context, page }) => {
  await first(context, page, name, true); await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); }); await page.goto("/customer/"); expect(await page.evaluate(() => Notification.permission)).toBe("default"); await expect(page.getByRole("heading", { name: "Get order alerts" })).toBeVisible(); await still(page); await locked(page, name, { known: [/photo extra/] });   // the photo lies under its shade in the drawing. Story 2052: a headless browser says "denied"; this is a phone not asked yet
});
for (const name of ["v3-008-d", "v3-008-n", "v3-008-360"]) test(`${name}: where does the food go`, async ({ context, page }) => {
  await first(context, page, name); await page.goto("/customer/"); await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible(); await still(page); await locked(page, name, { ...upTo(name), known: [RIDER] });
});
for (const name of ["mm-008b-d", "mm-008b-n"]) test(`${name}: location is blocked`, async ({ context, page }) => {
  await first(context, page, name); await context.addInitScript(() => { navigator.geolocation.getCurrentPosition = (_ok, no) => no?.({ code: 1, message: "no" } as GeolocationPositionError); navigator.permissions.query = async () => ({ state: "denied" }) as PermissionStatus; });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Use my current location" }).click(); await expect(page.getByText("Location is blocked in your phone. Search works.")).toBeVisible(); await still(page); await locked(page, name, { known: [RIDER] });
});
for (const name of ["mm-008o-d", "mm-008o-n"]) test(`${name}: no internet`, async ({ context, page }) => {
  await first(context, page, name); await page.goto("/customer/"); await still(page); await context.setOffline(true); await page.getByRole("button", { name: "Use my current location" }).click(); await expect(page.getByText("No internet. Connect and tap again.")).toBeVisible(); await locked(page, name, { known: [RIDER] });
});
test("v3-008-busy: the phone is looked for", async ({ context, page }) => {
  await first(context, page, "v3-008-busy"); await context.addInitScript(() => { navigator.geolocation.getCurrentPosition = () => undefined; });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Use my current location" }).click(); await expect(page.getByRole("heading", { name: "Finding you" })).toBeVisible(); await still(page); await locked(page, "v3-008-busy", { known: [RIDER, /box (missing|extra): 20\d,89\d/] });
});
test("v3-find-d: one tap, the kitchen is found, the menu opens at that point", async ({ context, page }) => {
  const net = await first(context, page, "v3-find-d"); await phoneAt(context, { lat: 28.5588, lng: 77.2028 }); net.state.kitchensDelay = 2500; net.state.nearPin = "110016";
  await page.goto("/customer/"); await page.getByRole("button", { name: "Use my current location" }).click(); await expect(page.getByRole("heading", { name: "Finding your kitchen" })).toBeVisible(); await page.waitForTimeout(900); await locked(page, "v3-find-d", { known: [RIDER] });
  await expect(page.getByText("Where you are now")).toBeVisible({ timeout: 10_000 });
});
const far = async (context: BrowserContext, page: Page, name: string, address = "Sector 62, Noida, Uttar Pradesh 201301") => { const net = await first(context, page, name); await page.goto("/customer/"); await typePlace(page, "110099", address); await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); await still(page); return net; };
const LONG = "Flat 1203, Tower B, Shri Radha Krishna Residency Phase 2, Near Old Hanuman Mandir, Kankarbagh Main Road, Patna, Bihar 800020";
for (const [name, address] of [["v3-sl-a"], ["v3-sl-night"], ["v3-sl-long", LONG]] as [string, string?][]) test(`${name}: not here yet`, async ({ context, page }) => { await far(context, page, name, address); await locked(page, name, { known: name === "v3-sl-night" ? [/255,222,89/, /photo (moved|missing|extra)/] : [/photo (moved|missing|extra)/] }); });   // night: drawn before CR-0094, which makes the quiet buttons white
test("v3-sl-err: Tell me with no internet", async ({ context, page }) => {
  await far(context, page, "v3-sl-err"); await context.setOffline(true); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await expect(page.getByText("No internet. Connect and tap again.")).toBeVisible(); await locked(page, "v3-sl-err", { known: [/photo (moved|missing|extra)/] });
});
for (const [name, offer] of [["v3-012-d", 10000], ["v3-012-n", 10000], ["v3-012b-d", 0], ["v3-012b-n", 0]] as const) test(`${name}: the letter`, async ({ context, page }) => {
  const net = await far(context, page, name); net.state.areaRequest = { ok: true, offer_paise: offer }; await page.getByRole("button", { name: "Tell me when you come here" }).click(); await expect(page.getByRole("heading", { name: "You found us early. Thank you." })).toBeVisible(); await page.waitForTimeout(300); await locked(page, name);
});
