// Stage 7: what the admin app does (the look is held by locked/admin.spec.ts). It takes the place of the thirty older admin specs, whose promises that still stand are here.
import { expect, test, type Page } from "@playwright/test";
import { admin, ago, clockAt, DAY, id, KITCHENS, MEERA, ONE, PEOPLE, SAID, WORK, type Net } from "./adminCity";
import { nothingWider } from "./adminFits";
import { OWNER_EMAIL } from "../../src/lib/admin";
import { scan, setup } from "./helpers";

const tab = (page: Page, n: string) => page.locator(".ui-tabs").getByRole("button", { name: n }).click();
const btn = (page: Page, n: string | RegExp) => page.getByRole("button", { name: n }).first();
const tap = (page: Page, n: string | RegExp) => btn(page, n).click();
const see = (page: Page, t: string | RegExp) => expect(page.getByText(t).first()).toBeVisible();
const head = (page: Page, t: string | RegExp) => expect(page.getByRole("heading", { level: 1, name: t })).toBeVisible();
const sent = (net: Net, name: string) => net.calls.rpc.filter((r) => r.name === name).map((r) => r.body);
const foot = (page: Page) => page.locator(".ks-foot p");
const A = (net: Net) => net.state.answers;

test("cancel: a reason first; the server gets it once, the list is read again, and a refusal is said in the sheet", async ({ context, page }) => {
  const net = await admin(context, page, { one: MEERA });
  let no = true; A(net).admin_cancel_v1 = () => (no ? { ok: false, message: "It is delivered already." } : { ok: true });
  await tap(page, /^Meera/); await tap(page, "Cancel order");
  const sheet = page.getByRole("dialog"), act = sheet.getByRole("button", { name: "Cancel order" });
  await expect(act).toBeDisabled();
  await sheet.getByRole("button", { name: "Something else" }).click();
  await expect(act).toBeDisabled();
  await sheet.getByLabel("Say why").fill("The road is closed today");
  await act.click();
  await expect(sheet.getByRole("alert")).toHaveText("It is delivered already.");
  no = false; const before = sent(net, "admin_orders_v1").length;
  await sheet.getByRole("button", { name: "Ordered twice" }).click(); await act.dblclick();
  await expect(sheet).toHaveCount(0);
  expect(sent(net, "admin_cancel_v1")).toEqual([{ p_order: MEERA.id, p_code: "other", p_words: "The road is closed today" }, { p_order: MEERA.id, p_code: "twice", p_words: null }]);
  await expect.poll(() => sent(net, "admin_orders_v1").length).toBeGreaterThan(before);
});
test("low stars: a call takes the line off, and money back by his own UPI app is marked only after he says it went", async ({ context, page }) => {
  const net = await admin(context, page, { one: SAID() }); Object.assign(A(net), { admin_answer_v1: { ok: true }, admin_money_back_v1: { ok: true, by_hand: true } });
  await page.evaluate(() => document.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest('a[href^="tel:"], a[href^="upi:"]')) e.preventDefault(); }, true));
  await tap(page, /^2 stars/);
  await page.locator(".ks-foot").getByRole("link", { name: "Call Neha" }).click();
  await expect.poll(() => sent(net, "admin_answer_v1")).toEqual([{ p_order: id("7c3a"), p_kind: "stars" }]);
  await tap(page, "Money back");
  await expect(page.getByRole("dialog").getByRole("button", { name: "Open UPI app" })).toBeDisabled();
  await page.getByLabel("UPI ID").fill("neha@okbank");
  const link = page.getByRole("link", { name: "Open UPI app" });
  expect(await link.getAttribute("href")).toBe("upi://pay?pa=neha%40okbank&pn=Neha&am=380.00&cu=INR&tn=GoServe%207c3a");
  await link.click(); await see(page, "To neha@okbank");
  expect(sent(net, "admin_money_back_v1")).toEqual([]);
  await tap(page, "Yes, sent"); await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent(net, "admin_money_back_v1")).toEqual([{ p_order: id("7c3a") }]);   // the UPI ID never leaves the phone
});
test("the bill of an order: a free delivery says Free, an old order without a bill shows only its total", async ({ context, page }) => {
  const net = await admin(context, page, { one: { ...MEERA, bill: { items_paise: 36000, fees: { delivery_paise: 0 } }, total_paise: 36000 } }); await tap(page, /^Meera/); const slip = page.locator(".ui-slip"); await expect(slip).toContainText("DeliveryFree"); await expect(slip).toContainText("Cash at the door₹360");
  A(net).admin_order_v1 = { ...MEERA, bill: null }; await page.goBack(); await tap(page, /^Meera/); await expect(slip).toContainText("₹380"); await expect(slip).not.toContainText("Delivery");
});
test("money not collected: he says how it came", async ({ context, page }) => {
  const o = ONE("7c3b", "Ravi", "9876543213", "delivered", clockAt(7, 0), { money_due_reason: "will_pay_later", asks: { stars: false, money: true } }), net = await admin(context, page, { one: o }); A(net).money_due_paid_v1 = { ok: true };
  await tap(page, /^Money not collected/); await see(page, "Will pay later."); await tap(page, "It was paid"); await tap(page, "UPI"); await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent(net, "money_due_paid_v1")).toEqual([{ p_order: id("7c3b"), p_method: "upi_door" }]);
});
test("an order changes: the list follows by itself, and without the internet the last list stands with a line", async ({ context, page }) => {
  const net = await admin(context, page); await see(page, "Needs you");
  A(net).admin_orders_v1 = { ...DAY, needs: [], done: 12 }; net.push("UPDATE", { id: id("7c3f"), status: "accepted" });
  await see(page, "Nothing needs you"); await see(page, "3 live, 12 done today");
  A(net).admin_orders_v1 = "down"; net.push("UPDATE", { id: id("7c3f"), status: "ready" });
  await see(page, "No internet. This is what we last saw."); await see(page, "Asha Verma");
});
test("an alert's link opens its order; the phone's Back goes one page at a time", async ({ context, page }) => {
  await admin(context, page, { one: MEERA }); await see(page, "Needs you"); await page.goto(`/admin/?order_id=${MEERA.id}`); await head(page, "Meera");
  await page.goBack(); await head(page, "Orders");
  await tab(page, "City"); await tap(page, /^Hauz Khas/); await tap(page, /^Menu/); await tap(page, /^Veg thali/); await head(page, "Veg thali");
  for (const t of ["Menu", "Hauz Khas Kitchen", "City"]) { await page.goBack(); await head(page, t); }
});

test("people: a new rider needs a name and ten digits; one with no account gets a link to send", async ({ context, page }) => {
  const net = await admin(context, page, { change: (x) => { x.state.inviteOnAdd = true; } });
  await context.addInitScript(() => undefined); await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => { (window as unknown as { __t: string }).__t = t; } }, configurable: true }); });
  await tab(page, "City"); await tap(page, "Add a person"); await btn(page, /^Rider$/).click();
  await tap(page, "Add person"); await expect(foot(page)).toHaveText("Type the whole email.");
  await page.getByLabel("Email").fill("vikas@example.com"); await page.getByLabel("Name", { exact: true }).fill("Vikas"); await page.getByLabel("Mobile number").fill("98765 0000");
  await tap(page, "Add person"); await expect(foot(page)).toBeVisible(); expect(sent(net, "admin_add_person")).toEqual([]);
  await page.getByLabel("Mobile number").fill("98765 00002"); await btn(page, "Add person").dblclick(); await see(page, "Vikas is added");
  expect(sent(net, "admin_add_person")).toEqual([{ p_email: "vikas@example.com", p_kind: "rider", p_kitchen: null, p_name: "Vikas", p_phone: "9876500002" }]);
  await tap(page, "Copy link"); await expect(foot(page)).toHaveText("Link copied."); expect(await page.evaluate(() => (window as unknown as { __t: string }).__t)).toMatch(/\/rider\/$/);
  await page.goBack(); await head(page, "City");   // the form does not come back
});
test("people: with an account he is in at once; a refusal is said in words; the owner cannot be removed", async ({ context, page }) => {
  const net = await admin(context, page, { change: (x) => { x.state.people = [{ ...PEOPLE[0], email: OWNER_EMAIL }, ...PEOPLE.slice(1)]; } }); await tab(page, "City"); await tap(page, "Add a person");
  await page.getByLabel("Email").fill("new@example.com"); await tap(page, "Add person"); await expect(foot(page)).toHaveText("Pick a kitchen.");
  await page.getByRole("combobox").selectOption("k-2"); await tap(page, "Add person"); await head(page, "City"); expect(sent(net, "admin_add_person")[0]).toMatchObject({ p_kind: "kitchen", p_kitchen: "k-2" });
  await expect(page.locator(".ks-row", { hasText: OWNER_EMAIL })).toContainText("Owner"); await expect(page.getByRole("button", { name: OWNER_EMAIL })).toHaveCount(0);
  await tap(page, /priya@example.com/); await tap(page, "Remove"); await see(page, "Remove Priya?"); await tap(page, "Keep"); expect(sent(net, "admin_remove_person")).toEqual([]);
  await tap(page, /priya@example.com/); await tap(page, "Remove"); await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent(net, "admin_remove_person")).toEqual([{ p_kind: "admin", p_user: "a2", p_kitchen: null }]);
});
test("people: a rider without a name gets one; an invite is taken back; riders that cannot be read are said", async ({ context, page }) => {
  const net = await admin(context, page); A(net).admin_set_rider = null; await tab(page, "City");
  await tap(page, "Add name"); await page.getByLabel("Name", { exact: true }).fill("Vikas"); await page.getByLabel("Mobile number").fill("12"); await tap(page, "Save"); await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await page.getByLabel("Mobile number").fill("9876500002"); await tap(page, "Save"); await expect(page.getByRole("dialog")).toHaveCount(0); expect(sent(net, "admin_set_rider")).toEqual([{ p_user: "r3", p_name: "Vikas", p_phone: "9876500002" }]);
  await tap(page, "Send again to sonu@example.com"); await tap(page, "Take back"); await expect(page.getByText("Waiting to sign in")).toHaveCount(0); expect(sent(net, "admin_cancel_invite")).toEqual([{ p_id: "i1" }]);
  net.state.ridersFail = true; await page.reload(); await tab(page, "City"); await see(page, "Could not read the riders"); await see(page, "2 kitchens open");
});

test("a kitchen leaves: the word is typed, the server decides, and it can come back", async ({ context, page }) => {
  const net = await admin(context, page); Object.assign(A(net), { admin_kitchen_leaves_v1: { ok: true }, kitchen_turn_on: { ok: true } });
  await tab(page, "City"); await tap(page, /^Hauz Khas/); await tap(page, /^Remove this kitchen/); await see(page, "2 orders already placed, and today's cash.");
  const act = page.getByRole("dialog").getByRole("button", { name: "Remove" }); await page.getByLabel("Type REMOVE to go on").fill("remove"); await expect(act).toBeDisabled(); await page.getByLabel("Type REMOVE to go on").fill("REMOVE");
  net.state.kitchens = [{ ...KITCHENS[0], active: false }, ...KITCHENS.slice(1)]; await act.click(); await see(page, "This kitchen is off"); await see(page, "They finish the last 2 orders, then they are taken off.");
  expect(sent(net, "admin_kitchen_leaves_v1")).toEqual([{ p_kitchen: "k-1" }]);
  net.state.kitchens = KITCHENS.map((k) => ({ ...k })); await tap(page, "Turn back on"); await see(page, "Leaving GoServe"); expect(sent(net, "kitchen_turn_on")).toEqual([{ p_kitchen: "k-1" }]);
});
test("a kitchen's details: a wrong one is said and not sent; the place is kept with them", async ({ context, page }) => {
  const net = await admin(context, page); await tab(page, "City"); await tap(page, /^Hauz Khas/); await tap(page, /^Details/);
  await page.getByLabel("Food licence (FSSAI)").fill("123"); await tap(page, "Save"); await expect(foot(page)).toHaveText("The food licence has 14 digits.");
  await page.getByLabel("Food licence (FSSAI)").fill("12345678901234"); await page.getByLabel("Cooks in").fill("25"); await tap(page, "Save"); await head(page, "Hauz Khas Kitchen");
  expect(net.calls.kitchenWrites).toHaveLength(1); expect(net.calls.kitchenWrites[0]).toMatchObject({ method: "PATCH", body: { fssai: "12345678901234", prep_minutes: 25, phone: "9876500010", radius_m: 3000, pin_codes: ["110016", "110029"] } });
});
test("a new kitchen: the map gives the place, the reach and the address, and nothing is written before Save", async ({ context, page }) => {
  const net = await admin(context, page); net.state.geocode = { status: 200, body: { ok: true, address: "5, Saket, Delhi", pin: "110017" } };
  await tab(page, "City"); await tap(page, "Add a kitchen"); await tap(page, "Save kitchen"); await expect(foot(page)).toBeVisible(); expect(net.calls.kitchenWrites).toEqual([]);
  await page.getByLabel("Kitchen name").fill("Saket Kitchen"); await page.getByLabel("Phone").fill("98765 00012");
  await tap(page, /^Set the place/); await expect(btn(page, "Save")).toBeDisabled();
  await expect(page.locator(".as-ring")).toBeVisible(); const b = (await page.locator(".as-map").boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2 + 60;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 40, y - 50, { steps: 6 }); await page.mouse.up(); await expect(btn(page, "Save")).toBeEnabled();
  for (let i = 0; i < 3; i++) await tap(page, "More"); await see(page, "4.5 km"); await page.waitForTimeout(900); await tap(page, "Save");
  await see(page, /Up to 4.5 km/); await page.getByLabel("Address").fill("5, Saket, Delhi"); await page.getByLabel("Pin codes").fill("110017"); await tap(page, "Save kitchen"); await head(page, "City");
  expect(net.calls.kitchenWrites).toHaveLength(1); const w = net.calls.kitchenWrites[0]; expect(w).toMatchObject({ method: "POST", body: { name: "Saket Kitchen", radius_m: 4500, prep_minutes: 20, pin_codes: ["110017"] } }); expect(typeof w.body.lat).toBe("number");
});
test("the ring is true to the map: 3 km is 3 km on the ground, and more reach is a wider ring or a farther map", async ({ context, page }) => {
  const net = await admin(context, page); await tab(page, "City"); await tap(page, /^Hauz Khas/); await tap(page, /^Place and reach/); const ring = page.locator(".as-ring"); await expect(ring).toBeVisible();
  const wide = (await ring.boundingBox())!.width; await tap(page, "Less"); await see(page, "2.5 km"); expect((await ring.boundingBox())!.width / wide).toBeCloseTo(2.5 / 3, 1);
  await tap(page, "Save"); await head(page, "Hauz Khas Kitchen"); expect(net.calls.kitchenWrites[0].body).toMatchObject({ lat: 28.5494, lng: 77.2001, radius_m: 2500 });
});
test("the photo of the day: he says yes or no, once", async ({ context, page }) => {
  const net = await admin(context, page); A(net).kitchen_photo_answer_v1 = { ok: true }; await tap(page, /^Photo of today/); await tap(page, "Use it today"); await head(page, "Orders");
  expect(sent(net, "kitchen_photo_answer_v1")).toHaveLength(1); expect(sent(net, "kitchen_photo_answer_v1")[0]).toMatchObject({ p_kitchen: "k-1", p_use: true });
});

const PNG = { name: "a.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") }, SVG = { name: "a.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") };
const menu = async (page: Page) => { await tab(page, "City"); await tap(page, /^Hauz Khas/); await tap(page, /^Menu/); };
test("a dish: only what changed is sent; Save sleeps until something changed; a wrong price is said", async ({ context, page }) => {
  const net = await admin(context, page); await menu(page); await tap(page, /^Veg thali/); await expect(btn(page, "Save")).toBeDisabled();
  await page.getByLabel("Price").fill("₹0"); await tap(page, "Save"); await expect(foot(page)).toBeVisible(); expect(net.calls.menuWrites).toEqual([]);
  await page.getByLabel("Price").fill("₹135"); await page.getByRole("switch", { name: "On the menu" }).click(); await btn(page, "Save").dblclick(); await head(page, "Menu");
  expect(net.calls.menuWrites.map((w) => [w.method, w.body])).toEqual([["PATCH", { price_paise: 13500, available: false }]]);
});
test("a new dish with its photo: a drawing file is refused, a picture goes up first; the word DELETE takes a dish away", async ({ context, page }) => {
  const net = await admin(context, page); await menu(page); await tap(page, "Add a dish"); const file = page.locator('input[type="file"]');
  await file.setInputFiles(SVG); await expect(foot(page)).toHaveText("The photo must be a picture."); await file.setInputFiles(PNG); await expect(page.locator(".as-photo img")).toBeVisible();
  await page.getByLabel("Dish name").fill("Poori sabzi"); await page.getByLabel("Price").fill("90"); await page.getByRole("combobox").selectOption("Mains"); await tap(page, "Short line about the dish"); await page.getByLabel("Short line").fill("Five poori, aloo sabzi"); await tap(page, "Add dish"); await head(page, "Menu");
  expect(net.calls.uploads.filter((u) => u.includes("/menu"))).toHaveLength(1); expect(net.calls.menuWrites[0]).toMatchObject({ method: "POST", body: { name: "Poori sabzi", price_paise: 9000, category: "Mains", veg: true, description: "Five poori, aloo sabzi", kitchen_id: "k-1" } });
  await tap(page, /^Poha/); await tap(page, "Delete this dish"); await page.getByLabel("Type DELETE to go on").fill("DELETE"); await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(); await head(page, "Menu"); expect(net.calls.menuWrites[1].method).toBe("DELETE");
});

test("numbers: yesterday is asked for by its own day, and says how many ended early", async ({ context, page }) => {
  const net = await admin(context, page); await tab(page, "Numbers"); await see(page, "₹2,340"); await tap(page, "Yesterday"); await see(page, "Cash yesterday"); await see(page, "Ended early"); await see(page, "Monday, 26 Oct");
  expect(sent(net, "admin_numbers_v1").map((b) => b.p_day)).toEqual(expect.arrayContaining(["2026-10-27", "2026-10-26"]));
  await tap(page, /^Hauz Khas/); await head(page, "Hauz Khas Kitchen");
});

const set = async (page: Page, r: string | RegExp) => { await tab(page, "Settings"); await tap(page, r); };
test("settings: a number wakes Save, a wrong one is said, a switch works at once and falls back when it is refused", async ({ context, page }) => {
  const net = await admin(context, page); await set(page, /^Delivery fee/); await see(page, /₹20 and 10% now/); await expect(btn(page, "Save")).toBeDisabled();
  await page.getByLabel("Delivery fee").fill("₹999"); await tap(page, "Save"); await expect(foot(page)).toBeVisible(); expect(sent(net, "delivery_fee_set_v1")).toEqual([]);
  await tap(page, "Cancel"); await expect(page.getByLabel("Delivery fee")).toHaveValue("₹20"); await page.getByLabel("Off a sold-out swap").fill("15%"); await tap(page, "Save"); await expect.poll(() => sent(net, "swap_discount_set_v2")).toEqual([{ p_pct: 15 }]); expect(sent(net, "delivery_fee_set_v1")).toEqual([]);
  await page.goBack(); A(net).handover_switch_set_v1 = "down"; await tap(page, /^Hand-over/); const sw = page.getByRole("switch", { name: "At the door" }); await expect(sw).not.toBeChecked(); await sw.click(); await expect(foot(page)).toBeVisible(); await expect(sw).not.toBeChecked();
});
test("settings: each switch sends its own setting only", async ({ context, page }) => {
  const net = await admin(context, page), go = async (row: RegExp, name: string) => { await set(page, row); const s = page.getByRole("switch", { name }); await expect(s).toBeEnabled(); await s.click(); await page.waitForTimeout(150); await page.goBack(); await head(page, "Settings"); };
  await go(/^Offers/, "Early friend offer"); await go(/^Rider app/, "Incentive"); await go(/^Login/, "Email code"); await go(/^Payment methods/, "Cash at the door"); await go(/^Hand-over/, "At the kitchen");
  expect(sent(net, "early_friend_set_v2")).toEqual([{ p_on: true, p_amount_paise: 10000 }]); expect(sent(net, "rider_incentive_set_v2")).toEqual([{ p_on: false, p_amount_paise: 1000 }]);
  expect(sent(net, "email_login_set_v2")).toHaveLength(1); expect(sent(net, "otp_login_set_v2")).toEqual([]); expect(sent(net, "payment_methods_set_v2")).toHaveLength(1); expect(sent(net, "handover_switch_set_v1")).toHaveLength(1);
});
test("payment: with the company's keys on the server the two ways in the app are switches; the QR picture goes up", async ({ context, page }) => {
  const net = await admin(context, page, { change: (x) => { x.state.ready = { ok: true, sms: true, code: false, online: true }; } }); A(net).pay_way_set_v1 = { ok: true }; await set(page, /^Payment methods/);
  await page.getByRole("switch", { name: "Card in the app" }).click(); await expect.poll(() => sent(net, "pay_way_set_v1")).toEqual([{ p_way: "card", p_on: true }]); await expect(page.getByText("Not set up yet")).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles(PNG); await expect.poll(() => net.calls.uploads.some((u) => u.includes("/upi-qr/"))).toBe(true); await expect.poll(() => sent(net, "upi_qr_set_v2")).toHaveLength(1);
});
test("photos: words, order, and the last one cannot go", async ({ context, page }) => {
  const net = await admin(context, page), P = { id: "p0", object: "list/0a1b2c3d-0000-4000-8000-012345678910.jpg", line: "Tadka", under: "" }; Object.assign(A(net), { app_photos_get_v1: [P], app_photos_change_v1: (b: { p_what: string; p_line: string | null }) => ({ ok: true, photos: b.p_what === "add" ? [P, { ...P, id: "p1", line: "" }] : [{ ...P, line: b.p_line ?? P.line }] }) });
  await set(page, /^Welcome photos/); await tap(page, /^Photo 1/); for (const b of ["Show earlier", "Show later", "Remove"]) await expect(btn(page, b)).toBeDisabled();
  await page.getByLabel("Words on the photo").fill("Dal"); await tap(page, "Save"); await see(page, "Dal"); expect(sent(net, "app_photos_change_v1")[0]).toMatchObject({ p_list: "welcome", p_what: "words", p_id: "p0", p_line: "Dal" });
  await page.locator('input[type="file"]').setInputFiles(PNG); await head(page, "Photo 2"); expect(net.calls.uploads.some((u) => u.includes("/app-photos/list/"))).toBe(true); await btn(page, "Remove").click(); await head(page, "Welcome photos");
});
test("is everything working: red when orders stopped, with the details to send; Settings carries the yellow sign", async ({ context, page }) => {
  const net = await admin(context, page, { change: (x) => { x.state.answers.admin_working_v1 = { ...WORK, stopped_at: ago(3) }; } }); await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: async (d: { text: string }) => { (window as unknown as { __s: string }).__s = d.text; }, configurable: true }); });
  await tab(page, "Settings"); await see(page, "Orders cannot come in"); await tap(page, /^Is everything/); await tap(page, "Send details"); expect(await page.evaluate(() => (window as unknown as { __s: string }).__s)).toContain("STOPPED: Placing an order");
  A(net).admin_working_v1 = { ...WORK, kitchens: WORK.kitchens.map((k) => ({ ...k, phones: 1, seen: ago(0) })) }; await tap(page, "Check again"); await see(page, "Everything works"); await expect(page.getByText("Send details")).toHaveCount(0);
});
test("the simulator: switches, one step, numbers with one Save, and the two words", async ({ context, page }) => {
  const net = await admin(context, page); await set(page, /^Simulator/); await see(page, "137"); const acts = () => net.calls.sim.map((s) => (s.body as { action: string }).action);
  await page.getByRole("switch", { name: "City moves every minute" }).click(); await see(page, "The city moves every minute."); await tap(page, "Move the city one step"); await expect.poll(acts).toEqual(expect.arrayContaining(["status", "enable", "tick"]));
  await tap(page, /^Kitchens/); await page.getByLabel("Turn an order away").fill("9%"); await tap(page, "Save"); await see(page, "Saved."); expect(net.calls.sim.at(-1)!.body).toMatchObject({ action: "knobs", reject_pct: 9, sold_out_pct: 3 }); await tap(page, "Add"); await expect.poll(acts).toContain("seed_kitchens"); await page.goBack(); await see(page, /Turn away 9%/);
  await tap(page, /^Reset the city/); await page.getByLabel("Type RESET to go on").fill("RESET"); await page.getByRole("dialog").getByRole("button", { name: "Reset" }).click(); await see(page, /^Gone:/); expect(acts().filter((a) => a === "reset")).toHaveLength(1);
  await tap(page, /^Clear everything/); await page.getByLabel("Type CLEAR to go on").fill("CLEAR"); await page.getByRole("dialog").getByRole("button", { name: "Clear" }).click(); await expect.poll(() => sent(net, "sim_clear_all").length).toBeGreaterThan(0);
});
test("the simulator on a server that does not allow it: no Clear everything", async ({ context, page }) => { await admin(context, page, { change: (x) => { x.state.sim.clear_allowed = false; } }); await set(page, /^Simulator/); await see(page, "137"); await expect(page.getByText("Clear everything")).toHaveCount(0); });

test("the door: an invite is claimed before the question who he is; sign out asks once and ends the session", async ({ context, page }) => {
  const net = await setup(context, page, []); Object.assign(net.state, { anonymous: false, userEmail: "new@example.com", claimGrant: "admin" }); await page.goto("/admin/"); await head(page, "Orders");
  await tab(page, "Settings"); await tap(page, /^Sign out/); await tap(page, "Stay"); await head(page, "Settings"); await tap(page, /^Sign out/); net.state.anonymous = true; net.state.admin = false; net.state.claimGrant = null; await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click(); await expect(btn(page, /Google/)).toBeVisible();
});
test("a slow server: the first page waits, and a failed first read offers Try again", async ({ context, page }) => { const net = await admin(context, page, { change: (x) => { x.state.answers.admin_orders_v1 = "down"; } }); await see(page, "Could not load"); A(net).admin_orders_v1 = DAY; await tap(page, "Try again"); await see(page, "Needs you"); });

for (const night of [false, true]) test(`no page has a serious contrast or role fault, ${night ? "Night" : "Day"}`, async ({ context, page }) => {
  test.setTimeout(90_000);
  if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* blocked */ } });
  await admin(context, page, { one: SAID() }); await see(page, "Needs you"); const ok = async (t: string) => { await page.waitForTimeout(350); expect(await scan(page), t).toEqual([]); };
  await ok("orders"); await tap(page, /^2 stars/); await see(page, "Money back"); await ok("order"); await tap(page, "Money back"); await ok("money back"); await tap(page, "Not now"); await page.goBack();
  await tab(page, "City"); await ok("city"); await tap(page, /^Hauz Khas/); await see(page, "₹1,840"); await ok("kitchen"); await tap(page, /^Details/); await ok("details"); await page.goBack(); await tap(page, /^Menu/); await see(page, "Poha"); await ok("menu"); await tap(page, /^Veg thali/); await ok("dish"); await page.goBack(); await page.goBack(); await page.goBack();
  await tab(page, "Numbers"); await see(page, "₹2,340"); await ok("numbers"); await tab(page, "Settings"); await see(page, "4 photos"); await ok("settings");
  for (const r of [/^Welcome photos/, /^Payment methods/, /^Rider app/, /^Who decides/, /^Is everything/, /^Simulator/]) { await tap(page, r); await page.waitForTimeout(200); await ok(String(r)); await page.goBack(); }
});
nothingWider();
