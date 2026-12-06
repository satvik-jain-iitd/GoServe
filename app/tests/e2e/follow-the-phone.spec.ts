// Story 1529 (with the "Delivering to" box of 1530): app open follows the phone, and the first-open screen shows once only.
// Near a saved address: that address. Away from all (changed by story 1548): the place stays and the box "Where should we deliver?" asks; never "Where you are now" by itself.
// Not found: the sheet, or Deliver to when there is no place.
// A customer on the Bill is never pulled, a cart never moves to another kitchen by itself, and the phone is never asked on open when it was not allowed before.
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { asked, comeBack, phoneLoc, setLoc, setup, whereBox } from "./helpers";
import { firstOpenToMenu } from "./firstOpen";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const HOME = { id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sampletown", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-01T10:00:00Z" };
const WORK = { id: "w1", label: "Work", address: "Tower B, Sector 62, Noida", pin_code: "110016", lat: 28.6208, lng: 77.3639, last_used_at: "2026-11-05T10:00:00Z" };   // used last
const AT_HOME = { latitude: 28.5683, longitude: 77.2436 };   // about 80 m from Home (near is 100 m, story 1608)
const AWAY = { latitude: 28.6139, longitude: 77.209 };   // about 6 km from Home, far from Work too
const placeOf = (row: typeof HOME) => ({ address: row.address, pin: row.pin_code, lat: row.lat, lng: row.lng, house: "", landmark: "", confirmed: true, id: row.id });
const stored = (context: BrowserContext, place: object, draft?: object) => context.addInitScript(([p, d]) => {
  if (window.localStorage.getItem("gs-place")) return;   // only when nothing is there, so a reload keeps what the app wrote
  window.localStorage.setItem("gs-place", JSON.stringify(p)); window.localStorage.setItem("gs-pin", (p as { pin: string }).pin);
  if (d) window.localStorage.setItem("gs-draft", JSON.stringify(d));
}, [place, draft ?? null] as const);
const header = (page: Page, name: RegExp) => page.getByRole("button", { name }).first();
const sheet = (page: Page) => page.getByRole("dialog", { name: "Where to bring your food?" });
const box = (page: Page) => page.getByRole("region", { name: "Serving at" });
const firstScreen = (page: Page) => page.getByRole("heading", { name: "Where does the food go?" });
const HERE_AWAY = { address: "Where you are now", pin: "110016", lat: AWAY.latitude, lng: AWAY.longitude, house: "", landmark: "", confirmed: false, id: null };   // the place a phone holds after its last address was deleted there
const anotherAddress = (page: Page) => whereBox(page).getByRole("button", { name: "Use another address" }).click();   // story 1548: far from every saved address, Deliver to opens from the box

test("I open the app at home: my phone is near my saved address Home, and Home is picked", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME, WORK];
  await stored(context, placeOf(WORK));   // the phone remembers Work, the address used last
  await phoneLoc(page, { perm: "granted", pos: AT_HOME });
  await page.goto("/customer/");
  await expect(header(page, /^Home\b/)).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await expect(page.getByRole("button", { name: "Confirm on the map" })).toHaveCount(0);   // a saved address with its pin is confirmed
});

test("I open the app somewhere else: my place stays, Where you are now is never picked by itself, and the box asks where to deliver (story 1548)", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME, WORK];
  await stored(context, placeOf(HOME));
  await phoneLoc(page, { perm: "granted", pos: AWAY });
  await page.goto("/customer/");
  await expect(whereBox(page)).toBeVisible();
  await expect(header(page, /^Home\b/)).toBeVisible();   // the place did not change by itself
  await expect(page.getByText("Where you are now")).toHaveCount(0);
  expect(net.calls.rpc.find((c) => c.name === "nearest_pin")?.body).toMatchObject({ p_lat: AWAY.latitude, p_lng: AWAY.longitude });   // our own table says if we deliver there
  expect(net.calls.geocode).toHaveLength(0);   // no Ola call on open
  expect(net.calls.addressWrites.filter((w) => w.method === "POST")).toHaveLength(0);   // nothing is saved as an address
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("gs-place")!))).toMatchObject({ id: "h1", confirmed: true });
});

test("A cart in progress: the place does not move by itself to another kitchen, the box asks, and no far strip shows (story 1548)", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME];
  net.state.nearPin = "110099";   // no kitchen serves the place the phone is at
  await stored(context, placeOf(HOME), { step: "menu", cart: { d1: 1 }, address: HOME.address, name: "", phone: "" });
  await phoneLoc(page, { perm: "granted", pos: AWAY });
  await page.goto("/customer/");
  await expect(whereBox(page).getByRole("button", { name: "Use current location" })).toBeDisabled();   // no kitchen of ours serves where the phone is
  await expect(page.getByText(/You are \d+ km from Home/)).toHaveCount(0);
  await expect(header(page, /^Home\b/)).toBeVisible();
  await expect(page.getByRole("button", { name: /View bill/ })).toBeVisible();   // the cart is still there
});

test("On the Bill I am never pulled: the place I chose stays", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME, WORK];
  await stored(context, placeOf(WORK), { step: "bill", cart: { d1: 1 }, address: WORK.address, name: "", phone: "" });
  await phoneLoc(page, { perm: "granted", pos: AT_HOME });
  await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
  await expect.poll(() => asked(page)).toBe(1);   // the phone was found
  await expect(page.getByRole("group", { name: "Serving at" })).toContainText(WORK.address);
  await expect(sheet(page)).toHaveCount(0);
});

for (const perm of ["prompt", null] as const) {
  test(`Never allowed (${perm ?? "no permissions.query, an older iPhone"}): the phone is not asked on open, and the sheet shows`, async ({ page, context }) => {
    const net = await setup(context, page, [], { pin: null });
    net.state.addresses = [HOME, WORK];
    await phoneLoc(page, { perm, pos: AT_HOME });
    await page.goto("/customer/");
    await expect(sheet(page)).toBeVisible();
    await expect(header(page, /^Work\b/)).toBeVisible();   // the address used last waits behind the sheet
    expect(await asked(page)).toBe(0);
    await sheet(page).getByRole("button", { name: "Use my current location" }).click();   // the ask comes on the customer's tap
    await expect(sheet(page)).toHaveCount(0);
    expect(await asked(page)).toBe(1);
    await expect(header(page, /^Home\b/)).toBeVisible();
  });
}

test("I delete my last address: I stay on Deliver to, and I do not see Where does the food go?", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME];
  await phoneLoc(page, { perm: "denied", pos: 1 });
  await page.goto("/customer/");
  await sheet(page).getByRole("button", { name: "View all" }).click();
  await page.getByRole("button", { name: "Edit or remove Home" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Home removed" })).toBeVisible();   // the 6 s Undo stays
  await expect.poll(() => net.state.addresses.length, { timeout: 10_000 }).toBe(0);
  await expect(page.getByRole("heading", { name: "Serving at", exact: true, level: 1 })).toBeVisible();
  await expect(firstScreen(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);   // no place, so no menu to go back to
  await expect(box(page)).toContainText("Location is blocked for GoServe");
  expect(net.calls.customerWrites.some((w) => typeof w.body.place_confirmed_at === "string")).toBe(true);   // the mark was set while Home was there
  net.state.customer = { name: "", phone: "", address: "", place_confirmed_at: "2026-11-01T10:00:00Z" };   // so the server holds it
  await page.reload();   // the next open: still not the first-open screen
  await expect(page.getByRole("heading", { name: "Serving at", exact: true, level: 1 })).toBeVisible();
  await expect(firstScreen(page)).toHaveCount(0);
});

test("I delete my last address away from it: Where you are now is picked", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [{ ...HOME, lat: AWAY.latitude, lng: AWAY.longitude }];   // the phone is at Home
  await phoneLoc(page, { perm: "granted", pos: AWAY });
  await page.goto("/customer/");
  await header(page, /^Home\b/).click();
  await page.getByRole("button", { name: "Edit or remove Home" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(() => net.state.addresses.length, { timeout: 10_000 }).toBe(0);
  await expect(box(page)).toContainText("Where you are now");
  await expect(firstScreen(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(header(page, /^Where you are now\b/)).toBeVisible();
});

test("I delete my last address with a cart, and my phone is in another kitchen's area: the bill is cleared, and the menu says so", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME];
  net.state.nearPin = "110017";   // another kitchen serves the place the phone is at
  const kitchens = net.state.kitchens as { id: string; name: string; pin_codes: string[] }[];
  kitchens.push({ ...kitchens[0], id: "k-2", name: "Saket Kitchen", pin_codes: ["110017"] });
  await stored(context, placeOf(HOME), { step: "menu", cart: { d1: 1 }, address: HOME.address, name: "", phone: "" });
  await phoneLoc(page, { perm: "granted", pos: AWAY });
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: /View bill/ })).toBeVisible();   // the cart of the Home kitchen
  await anotherAddress(page);
  await page.getByRole("button", { name: "Edit or remove Home" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(() => net.state.addresses.length, { timeout: 10_000 }).toBe(0);
  await expect(box(page)).toContainText("Where you are now");
  await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("gs-draft") ?? "{}").cart ?? {}).length)).toBe(0);   // the app chose this place, not the customer: the old kitchen's cart is not carried over
  // Story 1540: the cleared bill is said in words, on the menu, where the customer next sees his bill is gone. The taps on Deliver to do not use the line up.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator(".ui-greet-line")).toHaveText("Place changed. Your bill was cleared.");   // in the greeting box: nothing on the menu moves (owner's rule 23)
  await expect(page.locator(".ui-greet-line")).toHaveAttribute("role", "status");
  expect(await page.locator(".ui-greet-line").evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().height < 20)).toBe(true);   // one line, whole
  await expect(page.locator(".ui-closed-note")).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 800 });   // the narrow phone: still one whole line
  expect(await page.locator(".ui-greet-line").evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().height < 20)).toBe(true);
  await expect(page.getByRole("button", { name: /View bill/ })).toHaveCount(0);
});

test("The first-open screen shows once only: a customer who confirmed a place before, on a new phone, lands on Deliver to", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.customer = { name: "Amit", phone: "9876543210", address: "", place_confirmed_at: "2026-11-01T10:00:00Z" };   // the mark on the server
  await phoneLoc(page, { perm: "prompt", pos: "never" });
  await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Serving at", exact: true, level: 1 })).toBeVisible();
  await expect(firstScreen(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Get order alerts" })).toHaveCount(0);   // the alerts ask uses the same mark
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
});

test("A new customer sees the first-open screen, and Confirm & proceed sets the mark on the server", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.geocode = { status: 200, body: { ok: true, address: "Green Park, New Delhi, Delhi", pin: "110016", locality: "Green Park", town: "New Delhi" } };
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await phoneLoc(page, { perm: "granted", pos: AT_HOME });
  await page.goto("/customer/");
  await expect(firstScreen(page)).toBeVisible();
  expect(await asked(page)).toBe(0);   // a new customer is asked on the tap
  await firstOpenToMenu(page);
  await expect.poll(() => net.calls.customerWrites.some((w) => typeof w.body.place_confirmed_at === "string")).toBe(true);
});

// Rule 23 (review of PR 1550): on the first-open screen the line's box is the same for every cause, so no button moves when the cause changes.
for (const width of [360, 412]) {
  test(`The first open: the line keeps one box for every cause, and the buttons stay (${width} px)`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    await setup(context, page, [], { pin: null });
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG }));
    await phoneLoc(page, { perm: "granted", pos: 2 });
    await page.goto("/customer/");
    await page.getByRole("button", { name: "Use my current location" }).click();
    const line = page.getByRole("group", { name: "Your address" }).getByRole("status");
    const again = page.getByRole("button", { name: "Try again", exact: true });
    const search = page.getByRole("button", { name: "Search for my address" });
    const seen: Record<string, string> = {};
    const measure = async (name: string, words: string) => {
      await expect(line).toContainText(words);
      const [l, a, s] = [await line.boundingBox(), await again.boundingBox(), await search.boundingBox()].map((b) => `${Math.round(b!.width)}x${Math.round(b!.height)} at ${Math.round(b!.y)}`);
      seen[name] = `line ${l}, again ${a}, search ${s}`;
    };
    await measure("the phone's location is off", "Your phone's location may be off");
    await setLoc(page, { perm: "granted", pos: 3 }); await again.click();
    await measure("too slow", "Your phone has not found you yet");
    await setLoc(page, { perm: "denied", pos: 1 }); await again.click();
    await measure("refused", "Location is blocked for GoServe");
    await again.click();
    await measure("refused again", "Still blocked for GoServe");
    expect(new Set(Object.values(seen)).size, JSON.stringify(seen, null, 1)).toBe(1);
  });
}

test("Location is blocked on the first open: I see a true line, and no button does nothing when tapped", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await phoneLoc(page, { perm: "denied", pos: 1 });
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Use my current location" }).click();
  const line = page.getByRole("group", { name: "Your address" }).getByRole("status");
  await expect(line).toContainText("Location is blocked for GoServe");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(line).toHaveText("Still blocked for GoServe. Allow location for GoServe in settings, or search for your address.");   // the second tap says something new
  expect(await asked(page)).toBe(2);
  await page.getByRole("button", { name: "Search for my address" }).click();
  await expect(page.getByRole("searchbox", { name: "Search an area or address" })).toBeFocused();   // story 1530: the one search
});

test("I turn location on and come back: my place is found without a tap", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME, WORK];
  await phoneLoc(page, { perm: "granted", pos: 2 });
  await page.goto("/customer/");
  await expect(sheet(page)).toBeVisible();
  await expect(header(page, /^Work\b/)).toBeVisible();
  await setLoc(page, { perm: "granted", pos: AT_HOME });
  await comeBack(page);
  await expect(sheet(page)).toHaveCount(0);
  await expect(header(page, /^Home\b/)).toBeVisible();
  const asks = await asked(page);
  await comeBack(page);   // story 1548: a find that worked is made again on a return (the customer may be somewhere new), with no ask to the customer; at home nothing changes
  await expect.poll(() => asked(page)).toBe(asks + 1);
  await page.waitForTimeout(300);
  await expect(header(page, /^Home\b/)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Deliver to: at home there is no Delivering to box and Home keeps Selected; away Home stays Selected too (story 1548: the place does not move by itself)", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME, WORK];
  await phoneLoc(page, { perm: "granted", pos: AT_HOME });
  await page.goto("/customer/");
  await header(page, /^Home\b/).click();
  await expect(page.getByRole("button", { name: "Serve at Home" })).toContainText("Selected");
  await expect(box(page)).toHaveCount(0);
  await phoneLoc(page, { perm: "granted", pos: AWAY });   // the next open is somewhere else
  await page.reload();
  await anotherAddress(page);
  await expect(page.getByRole("button", { name: "Serve at Home" })).toContainText("Selected");   // Home is still the place
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByText("Where you are now")).toHaveCount(0);
});

test("Nothing moves: when the location is found or not found, only the Delivering to box changes", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = [HOME, WORK];
  const rects = () => page.evaluate(() => [".ui-head", ".ui-search-box", ".ui-two-cards", "[aria-label='Serving at']", "[aria-label='Saved addresses']", ".ui-saved-row:nth-child(1)", ".ui-saved-row:nth-child(2)"]
    .map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [s, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }));
  await stored(context, HERE_AWAY);   // story 1548: the place is "Where you are now" only when the phone already holds it (the last address was deleted there)
  await phoneLoc(page, { perm: "granted", pos: AWAY });
  await page.goto("/customer/");
  await anotherAddress(page);
  await expect(box(page)).toBeVisible();
  const found = await rects();
  await setLoc(page, { perm: "granted", pos: 3 });   // the phone does not answer in time on the next tap
  await page.getByRole("button", { name: "Use current location" }).click();
  await expect(box(page)).toContainText("Your phone has not found you yet");
  expect(await rects()).toEqual(found);   // the box has the same place and size too; only its words differ
});

test("A saved address with no pin says Set the pin, and the pick on open skips it", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  net.state.addresses = [{ ...WORK, id: "o1", label: "Old flat", lat: null, lng: null, last_used_at: "2026-11-10T10:00:00Z" }, HOME];   // the old row was used last
  await phoneLoc(page, { perm: "prompt", pos: "never" });
  await page.goto("/customer/");
  await expect(header(page, /^Home\b/)).toBeVisible();
  const row = sheet(page).getByRole("button", { name: "Old flat has no pin. Set the pin" });
  await expect(row).toContainText("Set the pin");
  await sheet(page).getByRole("button", { name: "View all" }).click();
  await page.getByRole("button", { name: "Old flat has no pin. Set the pin" }).click();
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible();   // the tap opens the map, the row is not picked
});

// Reviewer's ask (15 Nov 2026): "Confirm on the map" from the Bill, and the pin is confirmed in ANOTHER postal code. The kitchen becomes the one that serves the new postal
// code and the customer stays on the Bill. Story 1540: the Bill says the kitchen changed, a dish both kitchens make shows the old price struck next to the new one, and a dish
// the new kitchen does not make stays on the Bill, struck, with "Take it out" (the sold-out pattern). Nothing changes without a word.
for (const same of [true, false]) {
  test(`Confirm on the map from the Bill, in another postal code: the other kitchen takes over, the Bill stays and says so (${same ? "it has my dish: the changed price is marked" : "it does not have my dish: the dish shows as not made, with Take it out"})`, async ({ page, context }) => {
    const net = await setup(context, page, [], { pin: null });
    net.state.geocode = { status: 200, body: { ok: true, address: "Saket, New Delhi, Delhi", pin: "110017", locality: "Saket", town: "New Delhi" } };
    const kitchens = net.state.kitchens as { id: string; name: string; pin_codes: string[] }[];
    kitchens.push({ ...kitchens[0], id: "k-2", name: "Saket Kitchen", pin_codes: ["110017"] });
    net.state.serve = { status: 200, body: { ok: true, serviceable: true, request_here: false, kitchens: [{ kitchen_id: "k-2", name: "Saket Kitchen", distance_m: 900, eta_min: 25, open: true }] } };
    await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG }));
    const dish = same ? { id: "d1", name: "Butter Chicken", price_paise: 35000 } : { id: "d9", name: "Dal Makhani", price_paise: 20000 };
    net.state.menuByKitchen = { "k-2": [dish] };   // the default quote answer prices kitchen B's dish at B's price
    await page.route("**/rest/v1/menu_items*kitchen_id=eq.k-2*", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ ...dish, image_url: null, image_credit: null }]) }));
    await stored(context, { address: "Where you are now", pin: "110016", lat: HOME.lat, lng: HOME.lng, house: "", landmark: "", confirmed: false, id: null });
    await page.goto("/customer/");
    await page.getByRole("button", { name: "Add Butter Chicken" }).click();
    await page.getByRole("button", { name: /View bill/ }).click();
    await expect(page.getByText("Hauz Khas Kitchen · 110016")).toBeVisible();
    await page.getByLabel("Phone").fill("9876543210");
    await page.getByRole("button", { name: "Confirm on the map" }).click();
    await page.getByRole("button", { name: "Confirm & proceed" }).click();
    await page.getByLabel("House, street, colony, ward").fill("B-12");
    await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();   // the Bill stays
    await expect(page.getByText("Saket Kitchen · 110017")).toBeVisible();   // the kitchen of the new postal code
    await expect(page.getByRole("button", { name: "Confirm on the map" })).toHaveCount(0);
    await expect(page.locator(".ui-head-under")).toHaveText(same ? "The kitchen changed. Prices are new." : "The kitchen changed.");   // "Prices are new" only when a price on the Bill changed
    const line = page.locator(".ui-slip-lines > div").filter({ hasText: "1 × Butter Chicken" });
    if (same) {
      await expect(line.locator("s")).toHaveText("320");   // the price it was, struck
      await expect(line).toContainText("350");   // the new kitchen's price
      await expect(page.getByTestId("bill-total")).toHaveText("₹350");
      await page.getByLabel("Phone").fill("9876543210");
      await page.getByRole("button", { name: /Place order/ }).click();
      await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
      expect(net.calls.place[0].body).toMatchObject({ kitchen_id: "k-2", expected_to_pay_paise: 35000, address: { pin_code: "110017" } });
    } else {
      await expect(page.getByRole("alert").filter({ hasText: "Butter Chicken is not made by this kitchen." })).toBeVisible();
      await expect(line).toHaveCSS("text-decoration-line", "line-through");
      await expect(page.getByTestId("bill-total")).toHaveText("₹0");   // it is not in the total
      await expect(page.getByRole("button", { name: /Fix the bill first/ })).toBeDisabled();
      await page.getByRole("button", { name: "Take it out" }).click();
      await expect(page.getByText("Nothing on it yet")).toBeVisible();
    }
  });
}
