// The screens of docs/screens.txt and the steps that reach them. Shared by screens.spec.ts (pictures) and overflow.webkit.spec.ts (iPhone width gate, story #999).
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { firstOpenToMenu, toMapFromBill } from "./firstOpen";
import { signinSetup, toCode, toEmail, toMobile } from "./signin-steps";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { answeredAt, ID, order, setup as baseSetup, typePlace, toDeliverTo, whereBox, openSetting } from "./helpers";
// Story 2013: the shared test kitchen has no hours now, so a run at 23:59 India meets an open kitchen. The accepted pictures
// were drawn with "Open till 11:59 pm": a page whose clock is pinned at NINE (screens.spec, screens-clock.spec) gets those hours back.
export const atNine = new WeakSet<Page>();
const setup: typeof baseSetup = async (context, page, initial, opts) => {
  const net = await baseSetup(context, page, initial, opts);
  if (atNine.has(page)) Object.assign(net.state.kitchens[0], { opens_at: "00:00:00", closes_at: "23:59:00" });
  return net;
};

export type Screen = { name: string; path: string; width: number; height: number; step: string };
export const screens: Screen[] = readFileSync(resolve(import.meta.dirname, "../../../docs/screens.txt"), "utf8")
  .split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
  .map((l) => {
    const [name, path, vp, step] = l.split("|").map((x) => x.trim());
    const [width, height] = vp.split("x").map(Number);
    return { name, path, width, height, step };
  });

export const NINE = new Date(2026, 9, 27, 9, 0, 0);   // the greeting depends on the clock

// The steps below are the ones the other specs already use to reach these screens.
// Story 829: `welcome` is the front door as production shows it (phone code switch off: Google only); `welcome-phone` is the same door with the switch on.
// The rows of the boards C9 to C13, the phone in the sample town, and Deliver to opened. serve: false answers "no kitchen reaches this".
// pin_code is the test kitchen's so the menu opens; the boards show the pin inside the words, which are untouched.
// The words are invented samples of the same length as the boards' rows (no person's name, no real house): the layout is tried the same way.
const BOARD_ROWS = [
  { id: "h1", label: "Home", address: "Z-900, In front of the Sample Park gate, Sample Garden Colony, Sampletown, Sample State 900001", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-08T10:00:00Z" },
  { id: "o1", label: "Office", address: "2nd floor, Sample Road, near the bus stand, Sampletown 900001", pin_code: "110016", lat: 28.5947, lng: 77.2432, last_used_at: "2026-11-07T10:00:00Z" },
  { id: "b1", label: "Parents", address: "Flat 00, Sample Nagar, Block K, Example Nagar Phase 2, Samplepur 900002", pin_code: "110016", lat: 26.0677, lng: 77.2432, last_used_at: "2026-11-06T10:00:00Z" },
  { id: "w1", label: "Work", address: "000/0, Sample House Block Zero, Gali Number 0, Test Enclave, Testnagar 900003", pin_code: "110016", lat: 28.5677, lng: 72.2432, last_used_at: "2026-11-05T10:00:00Z" },
  { id: "s1", label: "Friend", address: "Room no. 000, beside Sample Tower, Example Nagar, Testpura, Examplecity 900004", pin_code: "110016", lat: 21.0677, lng: 77.2432, last_used_at: "2026-11-04T10:00:00Z" },
];
const RECENT_ROWS = [   // invented samples: a recent has a name, the customer's own words and a confirmed point
  { id: "r1", name: "Sample Nagar", address: "Flat 2, near the park gate, Sample Nagar", pin_code: "110016", lat: 28.5711, lng: 77.2460, house: "Flat 2", landmark: "the park gate", used_at: "2026-10-26T10:00:00Z" },
  { id: "r2", name: "Example Market", address: "Shop 9, Example Market, Sampletown", pin_code: "110016", lat: 28.5615, lng: 77.2389, house: "Shop 9", landmark: null, used_at: "2026-10-25T10:00:00Z" },
];
const viaSheet = async (page: Page) => {   // CR-0096: with more than two addresses the sheet has View all; else it is closed and the address on the menu's top opens the page
  const sheet = page.getByRole("dialog", { name: "Where to bring your food?" }), all = sheet.getByRole("button", { name: /^View all/ });
  await expect(sheet).toBeVisible();
  if (await all.count()) return void (await all.click());
  await page.keyboard.press("Escape"); await toDeliverTo(page);
};   // stories 1529 and 1526: the phone was not found and there are saved addresses
async function deliverFrom(context: BrowserContext, page: Page, path: string, rows: number, o: { serve?: boolean; locate?: boolean; recents?: object[] } = {}) {
  const net = await setup(context, page, [], { pin: o.locate === false ? null : "110016" });   // the test kitchen serves 110016; the rows keep the boards words. Phone not found: a new phone takes the address used last
  net.state.addresses = BOARD_ROWS.slice(0, rows);
  net.state.recents = o.recents ?? [];
  net.state.geocode = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sampletown, Sample State", pin: "900001", locality: "Sampletown", town: "Sampletown" } };
  if (o.serve === false) net.state.serve = { status: 200, body: { ok: true, serviceable: false, kitchens: [] } };
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64") }));
  if (o.locate !== false) { await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5677, longitude: 77.2432 }); }   // locate: false = the phone's location is off
  if (o.locate !== false && rows === 0) {   // story 1548, board C11: the last address was deleted here, so the place is where the phone is; the box "Where should we deliver?" is not this board
    await context.addInitScript(() => { window.localStorage.setItem("gs-place", JSON.stringify({ address: "Where you are now", pin: "110016", lat: 28.5677, lng: 77.2432, house: "", landmark: "", confirmed: false, id: null })); window.localStorage.setItem("gs-pin", "110016"); });
    await answeredAt(context, { latitude: 28.5677, longitude: 77.2432 });
  }
  await page.goto(path);
  if (o.locate === false && rows > 0) await viaSheet(page); else await toDeliverTo(page);   // story 1529: the place follows the phone; not found, the sheet is over the menu
  await expect(page.getByRole("heading", { name: "Serving at", exact: true, level: 1 })).toBeVisible();
}

export const STEPS: Record<string, (context: BrowserContext, page: Page, path: string) => Promise<void>> = {
  welcome: async (context, page, path) => { await setup(context, page, [], { guest: true }); await page.goto(path); await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible(); },
  "welcome-phone": async (context, page, path) => { const net = await setup(context, page, [], { guest: true }); net.state.otpLogin = true; await page.goto(path); await expect(page.getByRole("button", { name: "Continue with mobile" })).toBeVisible(); },   // epic 1953: the switch on adds the mobile way under Google
  // Epic 1953: the three ways, and the number, email, password and code steps (boards in canvas-work/signin-frames).
  "welcome-three": async (context, page, path) => { await signinSetup(context, page, { size: page.viewportSize()! }); await page.goto(path); await expect(page.getByRole("button", { name: "Continue with email" })).toBeVisible(); },
  "signin-number": async (context, page) => { await signinSetup(context, page, { size: page.viewportSize()! }); await toMobile(page); },
  "signin-email": async (context, page) => { await signinSetup(context, page, { size: page.viewportSize()! }); await toEmail(page); },
  "signin-password": async (context, page) => { await signinSetup(context, page, { size: page.viewportSize()! }); await toEmail(page); await page.getByLabel("Email", { exact: true }).fill("asha@example.com"); await page.getByRole("button", { name: "Continue" }).click(); await expect(page.getByRole("heading", { name: "Set a password" })).toBeVisible(); },
  "signin-code": async (context, page) => { await signinSetup(context, page, { size: page.viewportSize()! }); await toCode(page); },
  menu: async (context, page, path) => { await setup(context, page); await page.goto(path); await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible(); },
  bill: async (context, page, path) => {
    await setup(context, page); await page.goto(path);
    await page.getByRole("button", { name: "Add Butter Chicken" }).click();
    await page.getByRole("button", { name: /View bill/ }).click();
    await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  },
  "bill-far": async (context, page, path) => {   // story 1548, rule 11: the phone is 6 km from the delivery place; the Deliver to row says so, and nothing else on the Bill moves
    const net = await setup(context, page, [], { pin: null });
    const home = { id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sample Road, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" };
    net.state.addresses = [home];
    await context.addInitScript((h) => { window.localStorage.setItem("gs-place", JSON.stringify({ address: h.address, pin: h.pin_code, lat: h.lat, lng: h.lng, house: "", landmark: "", confirmed: true, id: h.id })); window.localStorage.setItem("gs-pin", h.pin_code); window.localStorage.setItem("gs-draft", JSON.stringify({ step: "bill", cart: { d1: 1 }, address: h.address, name: "", phone: "9876543210" })); }, home);
    await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.6139, longitude: 77.209 });
    await page.goto(path); await expect(page.getByText("You are far from this address")).toBeVisible();
  },
  // Story 1540 (review of PR 1546, note 16): the Bill after the place moved to another kitchen. The header line, one struck old price, one "is not made by this kitchen." row with "Take it out".
  "bill-kitchen-changed": async (context, page, path) => {
    const net = await setup(context, page, [], { pin: null });
    const dish = (id: string, name: string, price_paise: number) => ({ id, name, price_paise, image_url: null, image_credit: null });
    net.state.menu = [dish("d1", "Butter Chicken", 32000), dish("d2", "Dal Makhani", 22000)];
    const kitchens = net.state.kitchens as { id: string; name: string; pin_codes: string[] }[];
    kitchens.push({ ...kitchens[0], id: "k-2", name: "Saket Kitchen", pin_codes: ["110017"] });   // the other kitchen: its own dish id, a new price, no Dal Makhani
    await page.route("**/rest/v1/menu_items*kitchen_id=eq.k-2*", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([dish("b1", "Butter Chicken", 35000)]) }));
    net.state.menuByKitchen = { "k-2": [dish("b1", "Butter Chicken", 35000)] };   // the default quote answer prices kitchen B at its own price, as the real server does
    net.state.geocode = { status: 200, body: { ok: true, address: "Saket, New Delhi, Delhi", pin: "110017", locality: "Saket", town: "New Delhi" } };
    net.state.serve = { status: 200, body: { ok: true, serviceable: true, request_here: false, kitchens: [{ kitchen_id: "k-2", name: "Saket Kitchen", distance_m: 900, eta_min: 25, open: true }] } };
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64") }));
    await context.addInitScript(() => { if (!window.localStorage.getItem("gs-place")) { window.localStorage.setItem("gs-place", JSON.stringify({ address: "Where you are now", pin: "110016", lat: 28.5677, lng: 77.2432, house: "", landmark: "", confirmed: false, id: null })); window.localStorage.setItem("gs-pin", "110016"); } });
    await page.goto(path);
    await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: "Add Dal Makhani" }).click();
    await page.getByRole("button", { name: /View bill/ }).click();
    await page.getByLabel("Phone").fill("9876543210");
    await page.getByRole("button", { name: "Confirm on the map" }).click(); await page.getByRole("button", { name: "Confirm & proceed" }).click();
    await page.getByLabel("House, street, colony, ward").fill("Flat 4"); await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByText("Saket Kitchen · 110017")).toBeVisible();
    await expect(page.locator(".ui-head-under")).toHaveText("The kitchen changed. Prices are new.");
    await expect(page.locator(".ui-slip-lines s.was")).toContainText("320");
    await expect(page.getByRole("button", { name: "Take it out" })).toBeVisible(); },
  account: async (context, page, path) => { const net = await setup(context, page); net.state.phoneUser = true; await page.goto(path);   // story 829: signed in by phone code (no Google name), so You shows the Google row as in the accepted picture
    await page.getByRole("button", { name: "Account" }).click(); await expect(page.getByTestId("account")).toBeVisible(); },
  cancelled: async (context, page, path) => {   // story 916: the slip after a cancel
    const net = await setup(context, page, [order("placed")]); net.state.supportPhone = "9000000000"; await page.goto(path);   // story 1745: the admin set a support number, so the foot shows Call support
    await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
    net.push("UPDATE", order("cancelled", "2020-01-01T10:01:00Z")); await expect(page.locator(".ui-stamp", { hasText: "Cancelled" })).toBeVisible({ timeout: 5000 }); },
  "add-kitchen": async (context, page, path) => {   // story 923: the admin's Add kitchen form
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: "Add a kitchen" }).click();
    await expect(page.getByLabel("Kitchen name")).toBeVisible(); },
  // Story 1052: the boards A11 and A12 with their own data (a kitchen in the sample town). The clock is fixed, so the row says "set 27 Oct" where the board says "set 6 Nov".
  "kitchen-pin": async (context, page, path) => {   // board A12: the kitchen's place on the shared map, Save location
    const net = await setup(context, page); net.state.admin = true;
    net.state.geocode = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64") }));
    await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
    await page.goto(path); await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: "Add a kitchen" }).click();
    await page.getByLabel("Kitchen name").fill("Sampletown chhole bhature"); await page.getByLabel("Pin codes").fill("900001");
    await page.locator(".ui-locrow").click(); await page.getByRole("button", { name: "Current Location" }).click();
    await expect(page.getByRole("button", { name: "Save location" })).toBeEnabled(); },   // story 1500: no lookup at rest, so no "Inside <pin>" line
  "add-kitchen-location": async (context, page, path) => {   // board A11: the Add a kitchen form with the Location row filled
    await STEPS["kitchen-pin"](context, page, path);
    await page.getByRole("button", { name: "Save location" }).click();
    await expect(page.getByRole("region", { name: "Pin map" })).toHaveCount(0);   // story 1500: Save location looks the address up first; the form is typed in after the map closed
    await page.getByLabel("Address").fill("Sample lane, near bus stand"); await page.getByLabel("Phone").fill("9876500011");
    await page.getByLabel("Opens at").fill("11:00"); await page.getByLabel("Closes at").fill("22:00");
    await expect(page.locator(".ui-locrow")).toContainText("Sample Garden Colony, Sample Road"); await page.getByRole("heading", { name: "Add a kitchen" }).click(); },   // a click on the title takes the focus off Closes at: no ring in the picture
  // Story 1053: the boards T4 and T5 with their own words (Rahul, 1.2 km, 20 sec ago). The clock is fixed at NINE, so the door time is the test's, not the board's 8:12 pm.
  "tracker-rider-row": async (context, page, path) => {   // board T4: On the way with the rider row, no map in the page
    const net = await setup(context, page, [order("out_for_delivery", new Date(NINE.getTime() - 60_000).toISOString())]);   //
    net.state.riderCard = { name: "Rahul", phone: "9876543210" };
    Object.assign(net.state.kitchens[0], { lat: 28.57, lng: 77.24 });
    net.state.tracking = { rider_lat: 28.5792, rider_lng: 77.26, eta_lo_min: 8, eta_hi_min: 18, eta_late: false, updated_at: new Date(NINE.getTime() - 20_000).toISOString() };
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64") }));
    await page.clock.setFixedTime(NINE);   // story 2014: the row reads the clock once when it mounts; a running clock drew 21 or 22 sec on a slow load. Timers still run
    await page.goto(path); await expect(page.getByRole("link", { name: "See the rider on Google Maps" })).toBeVisible(); },
  // Story #1015: the boards E2a (big number), E1b (running late) and E1c (working out the time) with the clock fixed at NINE: 25 min from 9:00 am; story 1742: no "By" clock line any more (the board still shows "By 8:12 pm").
  "eta-big": async (context, page, path) => {   // board E2a
    const net = await setup(context, page, [order("preparing", "2020-01-01T10:02:00Z")]);
    net.state.tracking = { rider_lat: null, rider_lng: null, eta_lo_min: 25, eta_hi_min: 35, eta_late: false, updated_at: NINE.toISOString() };
    await page.goto(path); await expect(page.getByText("25 min", { exact: true })).toBeVisible(); },
  "eta-late": async (context, page, path) => {   // board E1b
    const net = await setup(context, page, [order("out_for_delivery", new Date(NINE.getTime() - 60_000).toISOString())]);
    net.state.tracking = { rider_lat: null, rider_lng: null, eta_lo_min: 8, eta_hi_min: 18, eta_late: true, updated_at: NINE.toISOString() };
    await page.goto(path); await expect(page.getByText("Waiting on the rider")).toBeVisible(); },
  "eta-working": async (context, page, path) => {   // board E1c
    const net = await setup(context, page, [order("preparing", "2020-01-01T10:02:00Z")]);
    net.state.tracking = { rider_lat: null, rider_lng: null, eta_lo_min: null, eta_hi_min: null, eta_late: false, updated_at: NINE.toISOString() };
    await page.goto(path); await expect(page.getByText("Working out the time")).toBeVisible(); },
  "menu-far": async (context, page, path) => {   // story 1548 (was story 1056, board SW2): 6 km from Home, the menu keeps Home in the header and the box "Where should we deliver?" is over it
    const net = await setup(context, page, [], { pin: null });
    const home = { id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sample Road, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" };
    net.state.addresses = [home];
    await context.addInitScript((h) => { window.localStorage.setItem("gs-place", JSON.stringify({ address: h.address, pin: h.pin_code, lat: h.lat, lng: h.lng, house: "", landmark: "", confirmed: true, id: h.id })); window.localStorage.setItem("gs-pin", h.pin_code); window.localStorage.setItem("gs-draft", JSON.stringify({ step: "menu", cart: { d1: 1 }, address: h.address, name: "", phone: "" })); }, home);
    await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.6139, longitude: 77.209 });
    await page.goto(path); await expect(whereBox(page).getByRole("button", { name: "Use current location" })).toBeEnabled();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)))); },   // the box has come up
  "menu-far-not-served": async (context, page, path) => {   // story 1548: the same box where no kitchen of ours serves the phone's place: the filled button is greyed, with the line under it
    const net = await setup(context, page, [], { pin: null });
    const home = { id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sample Road, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" };
    net.state.addresses = [home];
    net.state.nearPin = "110099";   // no kitchen serves the place the phone is at
    await context.addInitScript((h) => { window.localStorage.setItem("gs-place", JSON.stringify({ address: h.address, pin: h.pin_code, lat: h.lat, lng: h.lng, house: "", landmark: "", confirmed: true, id: h.id })); window.localStorage.setItem("gs-pin", h.pin_code); }, home);
    await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.6139, longitude: 77.209 });
    await page.goto(path); await expect(whereBox(page).getByText("We don't reach here yet")).toBeVisible();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)))); },
  // Story #1049: the first-open boards. The first-open screen is the location ask (A1, with step 3 of 4); Use my location opens the pin map at the phone (A1p).
  "first-open-ask": async (context, page, path) => {   // board A1
    await setup(context, page, [], { pin: null }); await page.goto(path); await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible(); },
  "alerts-ask": async (context, page, path) => {   // story #1049 part 2, board N0: order alerts, step 2 of 4
    await setup(context, page, [], { pin: null, alerts: true });
    await context.addInitScript(() => { if (typeof Notification === "undefined") (window as unknown as { Notification: unknown }).Notification = function () {}; Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); });   // an iPhone tab has no Notification: the picture needs one
    await page.goto(path); await expect(page.getByRole("heading", { name: "Get order alerts" })).toBeVisible(); },
  "no-kitchen": async (context, page, path) => {   // story #1049 part 3, board NK-A: no kitchen near this pin
    await setup(context, page, [], { pin: null }); await page.goto(path);
    await typePlace(page, "110099", "Sector 62, Noida, Uttar Pradesh 201301");
 await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); },
  "founder-note": async (context, page, path) => {   // story #1129, board NK-L2: the co-founder's letter after Tell me
    await setup(context, page, [], { pin: null }); await page.goto(path);
    await typePlace(page, "110099", "Sector 62, Noida, Uttar Pradesh 201301");
 await page.getByRole("button", { name: "Tell me when you come here" }).click();
    await expect(page.getByRole("heading", { name: "You found us early. Thank you." })).toBeVisible(); await page.evaluate(() => document.fonts.ready); },
  "first-open-pin": async (context, page, path) => {   // board A1p: the map at the phone; since CR-0109 it opens from the bill, not on the first open
    const net = await setup(context, page, [], { pin: null });
    net.state.geocode = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64") }));
    await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
    await page.goto(path); await firstOpenToMenu(page); await toMapFromBill(page); await expect(page.getByText("We deliver here", { exact: true })).toBeVisible(); },
  "location-off": async (context, page, path) => {   // story #1056, board SW3: the sheet over the menu (bug 1526, board LF-SHEET-Blocked)
    const net = await setup(context, page, [], { pin: null });
    net.state.addresses = BOARD_ROWS;   // CR-0096: the two last used, then View all 5
    await page.addInitScript(() => { Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: "denied" }) }, configurable: true }); });
    await page.goto(path); await expect(page.getByRole("dialog", { name: "Where to bring your food?" })).toBeVisible(); },
  "add-dish": async (context, page, path) => {   // story 923: the admin's Add dish form
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: /^Open kitchen Hauz Khas Kitchen/ }).click();
    await page.getByRole("button", { name: "Add a dish" }).click(); await expect(page.getByLabel("Dish name")).toBeVisible(); },
  "kitchen-dishes": async (context, page, path) => {   // story 1899: the admin's open kitchen with its dish rows (no baseline; the card-inset sweep adds it)
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: /^Open kitchen Hauz Khas Kitchen/ }).click();
    await expect(page.getByRole("button", { name: "Edit Butter Chicken" })).toBeVisible(); },
  "dish-edit": async (context, page, path) => {   // story 936: the Edit dish sheet, board M2-DishEdit
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: /^Open kitchen Hauz Khas Kitchen/ }).click();
    await page.getByRole("button", { name: "Edit Butter Chicken" }).click(); await expect(page.getByRole("dialog", { name: "Edit Butter Chicken" })).toBeVisible(); },
  "edit-kitchen": async (context, page, path) => {   // story #990: the Edit details sheet, board K-EditKitchen
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: /^Open kitchen Hauz Khas Kitchen/ }).click();
    await page.getByRole("button", { name: "Edit details" }).click(); await expect(page.getByRole("dialog", { name: "Edit Hauz Khas Kitchen" })).toBeVisible(); },
  "deliver-to": async (context, page, path) => {   // story #976: the Deliver to page, board C2-AddressSheet
    const net = await setup(context, page, [], { pin: null }); net.state.addresses = [
      { id: "h1", label: "Home", address: "Z-4, Green Park Extension, New Delhi", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" },
      { id: "o1", label: "Office", address: "Tower B, Connaught Place, New Delhi", pin_code: "110016", lat: 28.6315, lng: 77.2167, last_used_at: "2026-11-01T10:00:00Z" }];
    await page.goto(path);
    await viaSheet(page); await expect(page.getByRole("heading", { name: "Serving at", exact: true, level: 1 })).toBeVisible(); },
  "deliver-to-search": async (context, page, path) => {   // story #1036: Deliver to after a submitted search, board C8-SearchResults
    const net = await setup(context, page, [], { pin: null }); net.state.addresses = [
      { id: "h1", label: "Home", address: "Z-4, Green Park Extension, New Delhi", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" },
      { id: "o1", label: "Office", address: "Tower B, Connaught Place, New Delhi", pin_code: "110016", lat: 28.6315, lng: 77.2167, last_used_at: "2026-11-01T10:00:00Z" }];
    net.state.places = { status: 200, body: { ok: true, results: [
      { name: "Green Park", address: "Green Park, Delhi, 110016", lat: 28.5599, lng: 77.2065, pin: "110016", served: true },
      { name: "Green Park Extension", address: "Green Park Extension, Delhi, 110049", lat: 28.5575, lng: 77.206, pin: "110049", served: false }] } };
    await page.goto(path);
    await viaSheet(page);
    const box = page.getByRole("searchbox", { name: "Search an area or address" }); await box.fill("green park"); await box.press("Enter");
    await expect(page.getByText("Places · 2 found")).toBeVisible(); },
  "pin-map": async (context, page, path) => {   // story #1037: the one full-screen map, board C6-PinMap (tiles answered with one warm grey pixel, words and served answered by the mocks)
    const net = await setup(context, page, [], { pin: null }); net.state.addresses = [{ id: "h1", label: "Home", address: "Z-4, Green Park Extension, New Delhi", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" }];
    net.state.geocode = { status: 200, body: { ok: true, address: "Green Park, New Delhi, Delhi", pin: "110016", locality: "Green Park", town: "New Delhi" } };
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64") }));
    await page.goto(path); await viaSheet(page); await page.getByRole("button", { name: "Add new address" }).click();
    await expect(page.getByText("We deliver here", { exact: true })).toBeVisible(); },
  // Story 1051: the boards of batch B. The data is the boards' own (a phone in the sample town, the rows of C12), so the picture and the board can be laid side by side.
  "deliver-five": async (context, page, path) => {   // boards C12 (this; two rows and View all since story 1608)
    await deliverFrom(context, page, path, 5);
    await expect(page.getByRole("listitem")).toHaveCount(5); },
  "deliver-all": async (context, page, path) => {   // board C13: View all opened
    await STEPS["deliver-five"](context, page, path);
    await expect(page.getByRole("listitem")).toHaveCount(5); },
  "deliver-recents": async (context, page, path) => {   // story 1530, board LF4b: two saved rows, then "Recently searched" with two rows
    await deliverFrom(context, page, path, 2, { recents: RECENT_ROWS });
    await expect(page.getByRole("region", { name: "Recently searched" }).getByRole("listitem")).toHaveCount(2); },
  "deliver-removed": async (context, page, path) => {   // board C10: Home removed, the Undo bar
    await deliverFrom(context, page, path, 3);
    await page.getByRole("button", { name: "Edit or remove Home" }).click(); await page.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Home removed" })).toBeVisible(); },
  "deliver-empty": async (context, page, path) => {   // board C11: no saved address yet
    await deliverFrom(context, page, path, 0);
    await expect(page.getByText("No saved address yet")).toBeVisible(); },
  "edit-on-map": async (context, page, path) => {   // board ED1 (story 1421): Edit opens the filled details sheet over the map at the saved pin
    await deliverFrom(context, page, path, 3);
    await page.getByRole("button", { name: "Edit or remove Home" }).click(); await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Edit address" }).getByRole("button", { name: "Save changes" })).toBeVisible(); },
  "pin-map-far": async (context, page, path) => {   // board C6b: the pin far from the phone and outside our area; the no stands alone (v3-009)
    await deliverFrom(context, page, path, 3, { serve: false });
    await page.getByRole("button", { name: "Add new address" }).click();
    await expect(page.locator(".gs-here-dot")).toBeVisible();   // story 1502: the map follows the phone's first place; the phone moves only after that
    await context.setGeolocation({ latitude: 29.5677, longitude: 77.2432 });   // the phone moves away after the map opened: the pin is now far from it
    await page.getByRole("button", { name: "Confirm & proceed" }).click();   // story 1500: the no is said after Confirm's lookup
    await expect(page.getByText("We don't reach here yet")).toBeVisible(); },
  "pin-map-far-off": async (context, page, path) => {   // board C6d-off: the pin far outside our area, the phone's location off, so no distance line
    await deliverFrom(context, page, path, 3, { serve: false, locate: false });
    await page.getByRole("button", { name: "Add new address" }).click();
    await page.getByRole("button", { name: "Confirm & proceed" }).click();   // story 1500: the no is said after Confirm's lookup
    await expect(page.getByText("We don't reach here yet")).toBeVisible();
    await expect(page.getByText(/You are far from this address/)).toHaveCount(0);   // the counter is live: the sheet is up above, so zero is real
    await expect(page.getByText(/\b0 km\b/)).toHaveCount(0); },
  "pin-details": async (context, page, path) => {   // story #1038: the details sheet over the map, board C7-PinDetails
    await STEPS["pin-map"](context, page, path);
    await page.getByRole("button", { name: "Confirm & proceed" }).click();
    await expect(page.getByRole("dialog", { name: "Address details" })).toBeVisible(); },
  "remove-kitchen": async (context, page, path) => {   // story 955: the danger sheet, board D1-RemoveKitchen
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await page.getByRole("button", { name: "City", exact: true }).click(); await page.getByRole("button", { name: /^Open kitchen Hauz Khas Kitchen/ }).click();
    await page.getByRole("region", { name: "Leaving GoServe" }).getByRole("button", { name: /Remove this kitchen/ }).click();
    await expect(page.getByRole("dialog", { name: /^Remove / })).toBeVisible(); },
  "clear-everything": async (context, page, path) => {   // story 955: the danger sheet, board D2-ClearEverything
    const net = await setup(context, page); net.state.admin = true; await page.goto(path);
    await openSetting(page, "Simulator"); await page.getByRole("button", { name: "Clear everything" }).click();
    await expect(page.getByRole("dialog", { name: "Clear everything?" })).toBeVisible(); },
  "order-sheet": async (context, page, path) => {   // story 934: board K3-OrderSheet
    const net = await setup(context, page, [order("placed")]); net.state.kitchen = "k-1"; await page.goto(path);
    await page.getByRole("button", { name: "Open ticket 0f0f0f0f" }).click(); await expect(page.getByRole("dialog", { name: "Order 0f0f0f0f" })).toBeVisible(); },
  "order-decline": async (context, page, path) => {   // story 934: board K3-OrderDecline
    const net = await setup(context, page, [order("placed")]); net.state.kitchen = "k-1"; await page.goto(path);
    await page.getByRole("button", { name: "Open ticket 0f0f0f0f" }).click(); await page.getByRole("button", { name: "Decline 0f0f0f0f" }).click();
    await page.getByLabel("Reason").fill("We are out of butter chicken tonight, so this order cannot be made."); },
  declined: async (context, page, path) => {   // story 934: board T2-Declined
    await setup(context, page, [{ ...order("cancelled", "2020-01-01T10:02:00Z"), cancel_reason: "We are out of butter chicken tonight, so this order cannot be made." }]);
    await page.goto(path); await page.getByRole("button", { name: "History" }).click(); await page.getByRole("button", { name: /Butter Chicken/ }).click();
    await expect(page.getByRole("heading", { name: "Declined" })).toBeVisible(); },
  orders: async (context, page, path) => { await setup(context, page, [order("delivered", "2020-01-01T12:00:00Z", "2020-01-01T11:30:00Z"), { ...order("cancelled", "2020-01-01T10:10:00Z"), id: `${ID.slice(0, -1)}9`, client_order_key: "k2" }]); await page.goto(path); await page.getByRole("button", { name: "History" }).click(); await page.waitForLoadState("networkidle"); },   // story 1738: one delivered row (Order again) and one cancelled row, so the picture covers both
};
