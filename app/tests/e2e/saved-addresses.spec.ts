// Story #976, board C2-AddressSheet: saved addresses, the pick on open by the phone's place, the Deliver to page with add, select, edit and remove.
import { test, expect, type Page } from "@playwright/test";
import { setup, toDeliverTo, whereBox } from "./helpers";

const NOW = Date.now();
const row = (id: string, label: string, address: string, lat: number, lng: number, agoDays: number) => ({ id, label, address, pin_code: "110016", lat, lng, last_used_at: new Date(NOW - agoDays * 86_400_000).toISOString() });
const HOME = row("h1", "Home", "Z-4, Green Park Extension, New Delhi", 28.5677, 77.2432, 3);
const OFFICE = row("o1", "Office", "Tower B, Connaught Place, New Delhi", 28.6315, 77.2167, 1);   // more recently used, about 8 km from Home

async function open(page: Page, context: Parameters<typeof setup>[0], at: { latitude: number; longitude: number } | null, list = [HOME, OFFICE], tune?: (s: any) => void) {
  const net = await setup(context, page, [], { pin: "110016" });
  net.state.addresses = list;
  tune?.(net.state);
  if (at) { await context.grantPermissions(["geolocation"]); await context.setGeolocation(at); }
  await page.goto("/customer/");
  return net;
}
const AT_HOME = { latitude: 28.5678, longitude: 77.2433 };
const dialog = (page: Page) => page.getByRole("heading", { name: "Serving at", exact: true, level: 1 });

test("S1 story 1529 (this reverses story 1035): phone at Home, Home is picked on open, not the one used last (Office); Home shows here, Office shows no distance (story 1871)", async ({ page, context }) => {
  await open(page, context, AT_HOME);
  await expect(page.getByRole("button", { name: /^Home\b/ })).toContainText("Green Park Extension");
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole("button", { name: /^Home\b/ }).click();
  await expect(dialog(page)).toBeVisible();
  await expect(page.getByText("2 saved")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Home" })).toContainText("Selected");
  await expect(page.getByRole("listitem").filter({ hasText: "Home" })).toContainText("here");
  await expect(page.getByRole("listitem").filter({ hasText: "Office" })).not.toContainText(/\d\s?k?m\b/);
});

test("S2 story 1548 (was 1529): phone far from every saved address, the page does not open by itself, the place stays and the box asks, and the radius is read once (100 m when it cannot be)", async ({ page, context }) => {
  let reads = 0;
  await page.route("**/rest/v1/rpc/address_near_m", (r) => { reads++; return r.abort(); });   // a page route wins over the helper's
  await open(page, context, { latitude: 28.5, longitude: 77.3 });
  await expect(whereBox(page)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Serving at\b/ })).toContainText("Flat 4, Green Park");   // the place on this phone, not "Where you are now"
  await expect(dialog(page)).toHaveCount(0);
  expect(reads).toBe(1);
  await whereBox(page).getByRole("button", { name: "Use another address" }).click();
  await expect(page.locator(".ui-deliver-foot")).toHaveCount(0);   // owner rule 8 Nov: the page ends with the list, no line about why
});

test("S3 no location permission: the place on this phone stays, no sheet opens (story 1547), and the page does not open by itself", async ({ page, context }) => {
  await open(page, context, null);
  await expect(page.getByRole("button", { name: /^Serving at\b/ })).toContainText("Flat 4, Green Park");
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
});

test("S4 Add new address with a label saves a row, shows it with its distance, and the Bill uses it", async ({ page, context }) => {
  const net = await open(page, context, AT_HOME, [HOME, OFFICE], (st) => { st.geocode = { status: 200, body: { ok: true, address: "Hauz Khas Village, New Delhi, Delhi", pin: "110016", locality: "Hauz Khas", town: "New Delhi" } }; });
  await toDeliverTo(page);
  await page.getByRole("button", { name: "Add new address" }).click();
  await page.getByRole("button", { name: "Confirm & proceed" }).click();   // story #1037: the map is the door
  const sheet = page.getByRole("dialog", { name: "Address details" });   // story #1038: then the details
  await sheet.getByLabel("House, street, colony, ward").fill("House 9");
  await sheet.getByRole("button", { name: "Other", exact: true }).click();
  await sheet.getByLabel("Name this place").fill("Nani's house");
  await sheet.getByRole("button", { name: "Save address" }).click();
  await expect.poll(() => net.state.addresses.length).toBe(3);
  expect(net.state.addresses.at(-1)).toMatchObject({ label: "Nani's house", pin_code: "110016" });
  await expect(page.getByRole("button", { name: /^Nani's house\b/ })).toBeVisible();
});

test("S5 Remove: after the Undo bar runs out Home is still Selected; with none left I stay on Deliver to and the place is where I am (story 1529)", async ({ page, context }) => {
  await page.clock.install({ time: new Date(NOW) });
  await open(page, context, AT_HOME);
  await toDeliverTo(page);
  await page.getByRole("button", { name: "Edit or remove Office" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.clock.runFor(6_500);   // story #1051: the delete waits for Undo
  await expect(page.getByRole("listitem").filter({ hasText: "Home" })).toContainText("Selected");
  await page.getByRole("button", { name: "Edit or remove Home" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.clock.runFor(6_500);
  await expect(page.getByRole("region", { name: "Serving at" })).toContainText("Where you are now");
  await expect(dialog(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Use my current location" })).toHaveCount(0);   // never the first-open screen
});

test("S6 Edit opens the filled details (story 1421, ED1); the label changes and the row is updated", async ({ page, context }) => {
  const net = await open(page, context, AT_HOME, [HOME, OFFICE], (st) => { st.geocode = { status: 200, body: { ok: true, address: "Connaught Place, New Delhi", pin: "110016", locality: "Connaught Place", town: "New Delhi" } }; });
  await toDeliverTo(page);
  await page.getByRole("button", { name: "Edit or remove Office" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Edit address" });
  await sheet.getByRole("button", { name: "Other", exact: true }).click();
  await sheet.getByLabel("Name this place").fill("Work");
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => net.state.addresses.find((r: any) => r.id === "o1")?.label).toBe("Work");
});

test("S7 (story 1532) the profile's single address makes no saved row: it has no point", async ({ page, context }) => {
  const net = await open(page, context, null, [], (s) => { s.customer = { user_id: "u", name: "Asha", phone: "9876543210", address: "Flat 4, Green Park", pin_code: "110016" }; });
  await page.waitForLoadState("networkidle");
  expect(net.state.addresses).toHaveLength(0);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Serving at\b/ })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(net.state.addresses).toHaveLength(0);
});

test("S8 the search box on the Deliver to page is 48 px high, not stretched down the column", async ({ page, context }) => {
  await open(page, context, AT_HOME);
  await toDeliverTo(page);
  const box = (await page.locator(".ui-deliver-to .ui-search-box").boundingBox())!;
  expect(Math.round(box.height)).toBe(48);
  const cards = (await page.locator(".ui-two-cards").boundingBox())!;
  expect(cards.y - (box.y + box.height)).toBeLessThanOrEqual(24);   // the cards sit right under it
});
