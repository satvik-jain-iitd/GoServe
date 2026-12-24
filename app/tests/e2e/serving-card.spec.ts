// Story 1995: Your addresses says why the phone was not found, and what to do; a second tap says something new. How the card looks: locked/addresses.spec.ts.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { phoneLoc, setLoc, setup, toDeliverTo } from "./helpers";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const HOME = { id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" };
const AWAY = { latitude: 28.6139, longitude: 77.209 };   // about 6 km from Home
const hereAway = (context: BrowserContext) => context.addInitScript((p) => { window.localStorage.setItem("gs-place", JSON.stringify(p)); window.localStorage.setItem("gs-pin", p.pin); },
  { address: "Where you are now", pin: "110016", lat: AWAY.latitude, lng: AWAY.longitude, house: "", landmark: "", confirmed: false, id: null });
const card = (page: Page) => page.getByRole("region", { name: "Serving at" });

async function open(page: Page, context: BrowserContext, w: number) {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME];
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await hereAway(context);
  await phoneLoc(page, { perm: "granted", pos: AWAY });
  await page.setViewportSize({ width: w, height: 844 });
  await page.goto("/customer/");
  await toDeliverTo(page);
  await expect(card(page)).toBeVisible();
}

// Story 1995: a tap on location when it fails always shows what to do, and "blocked" only when the site's permission says so.
test("Given the page cannot tell a block from the phone's switch, when I tap Use current location twice, then the card says what to do and something new", async ({ page, context }) => {
  await open(page, context, 390);
  const again = page.getByRole("button", { name: "Use current location" });
  await setLoc(page, { perm: null, pos: 1 }); await again.click();
  await expect(card(page)).toContainText("Location is off or not allowed");
  await expect(card(page)).toContainText("Turn it on in settings, or search above.");
  await again.click();
  await expect(card(page)).toContainText("Still no location for GoServe");
  await setLoc(page, { perm: "granted", pos: 1 }); await again.click();
  await expect(card(page)).toContainText("Your phone's location may be off");
  await expect(card(page)).not.toContainText("blocked");
});
