// The breaks an outside review found on 24 Dec 2026, each replayed the way a customer runs into it. They run on the development server, whose doubled effects also show what a quick
// change of screens does. No drawing is compared here.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { phoneAt, setup } from "../helpers";
import { OWNER_JWT, signinSetup, toCode } from "../signin-steps";

const API = "https://test.supabase.co", ME = { lat: 28.5588, lng: 77.2028 };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const HIT = { name: "Sector 14", address: "Gurugram, Haryana", lat: 28.47, lng: 77.04, pin: "122001", served: true, from: "own" };
const K2 = { id: "k-2", name: "Gurgaon Kitchen", address: null, phone: null, pin_codes: ["122001"], open: true, active: true, opens_at: null, closes_at: null };
const row = (o: object) => ({ id: "a1", label: "Home", address: "B-12, Block C, Green Park, New Delhi", pin_code: "110016", ...ME, last_used_at: "2026-12-20T10:00:00Z", house: "B-12", landmark: null, ...o });
const wait = (ms: number) => new Promise((d) => setTimeout(d, ms));
const slow = (context: BrowserContext, url: string, ms: number, method?: string) => context.route(`${API}${url}`, async (r) => { const m = r.request().method(); if (m === "OPTIONS" || (method && m !== method)) return r.fallback(); await wait(ms); return r.fallback(); });
const place = async (page: Page) => JSON.parse((await page.evaluate(() => localStorage.getItem("gs-place"))) ?? "null");
/** Writes down whether the screen was ever empty: no words and no button, once something has shown. */
const watchBlank = (context: BrowserContext) => context.addInitScript(() => {
  const w = window as unknown as { __blank: number; __seen: boolean }; w.__blank = 0; w.__seen = false;
  setInterval(() => { const f = document.querySelector("main.frame"); if (!f) return; const shows = !!(f as HTMLElement).innerText.trim(); if (shows) w.__seen = true; else if (w.__seen) w.__blank++; }, 40);
});
const blanks = (page: Page) => page.evaluate(() => (window as unknown as { __blank: number }).__blank);
const firstOpen = async (context: BrowserContext, page: Page) => {
  await context.addInitScript(() => localStorage.setItem("gs_alerts_asked", "1"));
  const net = await setup(context, page, [], { pin: null });
  (net.state.kitchens as object[]).push(K2);
  net.state.places = { status: 200, body: { ok: true, results: [HIT] } } as never;
  await phoneAt(context, ME);
  return net;
};
const useMine = (page: Page) => page.getByRole("button", { name: "Use my current location" });
const toBill = async (page: Page) => { await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); };

for (const way of ["a new number", "the number of another account"] as const) test(`another person signs in on this phone with ${way}: nothing of the last one shows`, async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null }); net.state.addresses = [row({})]; net.state.otpLogin = true; await phoneAt(context, ME);
  await context.route(`${API}/functions/v1/otp/*`, (r) => {
    const w = r.request().url().split("/").pop(); if (r.request().method() === "OPTIONS" || w === "ready") return r.fallback();
    const body = w === "send" ? { ok: true, expires_in_s: 600, sent: true } : w === "claim" ? { ok: true, moved: 0 } : way === "a new number" ? { ok: true, linked: true, phone: "918888877777", user_id: "person-b" } : { ok: true, signed_in: true, phone: "918888877777", session: { access_token: OWNER_JWT, refresh_token: "r2", expires_in: 3600 } };
    if (w === "verify") net.state.anonymous = false;
    return r.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(body) });
  });
  await page.goto("/customer/"); await toBill(page); await expect(page.getByText(/Block C, Green Park/).first()).toBeVisible();
  net.state.anonymous = true;
  await page.evaluate(() => { localStorage.setItem("gs-device-user", "person-a"); localStorage.removeItem("gs-device-guest"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
  net.state.addresses = []; await page.reload();
  await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile", { exact: true }).fill("8888877777"); await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Digit 1").pressSequentially("123456");
  await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Block C/)).toHaveCount(0); expect(await place(page)).toBeNull(); expect(await page.evaluate(() => localStorage.getItem("gs-draft") ?? "")).not.toMatch(/Block C|"d1":[1-9]/);
});

test("while the postal code is slow the screen says it works, and a second thing cannot be started", async ({ page, context }) => {
  await firstOpen(context, page); await slow(context, "/rest/v1/rpc/nearest_pin", 3000);
  await page.goto("/customer/"); await useMine(page).click(); await page.waitForTimeout(400);
  await expect(page.getByRole("heading", { name: "Finding you" })).toBeVisible(); await expect(page.getByRole("button", { name: "Search for my address" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible({ timeout: 10_000 }); await expect(page.locator(".ui-where")).toContainText("Where you are now");
});

test("while the kitchen is looked up after the phone is found, the screen says so; an address service that hangs ends in the map", async ({ page, context }) => {
  const net = await firstOpen(context, page); net.state.nearPin = "";
  await context.route(`${API}/functions/v1/geocode**`, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : new Promise(() => undefined)));
  await context.route("**/nominatim.openstreetmap.org/**", () => new Promise(() => undefined));
  await page.goto("/customer/"); await useMine(page).click();
  await expect(page.getByRole("heading", { name: "Finding you" })).toBeVisible(); await page.waitForTimeout(1500); await expect(page.getByRole("heading", { name: "Finding you" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible({ timeout: 8000 });
});

test("a rough reading opens the map there, never a menu of the wrong kitchen", async ({ page, context }) => {
  await firstOpen(context, page); await context.setGeolocation({ latitude: ME.lat, longitude: ME.lng, accuracy: 2500 });
  await page.goto("/customer/"); await useMine(page).click(); await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible({ timeout: 10_000 }); expect(await place(page)).toBeNull();
});

test("a searched place that failed does not come back at a tap on Use my location", async ({ page, context }) => {
  const net = await firstOpen(context, page); net.state.places = { status: 200, body: { ok: true, results: [{ ...HIT, pin: "" }] } } as never;
  let down = true; await context.route(`${API}/rest/v1/rpc/nearest_pin`, (r) => (down && r.request().method() !== "OPTIONS" ? r.abort("internetdisconnected") : r.fallback()));
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).click(); await page.getByLabel("Search an area or address").fill("sector 14"); await page.getByRole("button", { name: /Sector 14/ }).click();
  await expect(page.getByText(/No internet/)).toBeVisible(); down = false; await useMine(page).click();
  await expect.poll(async () => (await place(page))?.lat).toBeCloseTo(ME.lat, 3);
});

test("location blocked, then allowed in the phone's settings: back in the app the button is awake", async ({ page, context }) => {
  await context.addInitScript(() => {
    const w = window as unknown as { __state: string }; w.__state = "denied";
    navigator.geolocation.getCurrentPosition = (ok, no) => (w.__state === "denied" ? no?.({ code: 1, message: "no" } as GeolocationPositionError) : ok({ coords: { latitude: 28.5588, longitude: 77.2028, accuracy: 20, speed: null } } as GeolocationPosition));
    navigator.permissions.query = async () => ({ state: w.__state }) as PermissionStatus;
  });
  await firstOpen(context, page); await page.goto("/customer/"); await useMine(page).click(); await expect(page.getByText("Location is blocked in your phone. Search works.")).toBeVisible(); await expect(useMine(page)).toBeDisabled();
  await page.evaluate(() => { (window as unknown as { __state: string }).__state = "granted"; document.dispatchEvent(new Event("visibilitychange")); });
  await expect(page.getByText(/Location is blocked/)).toHaveCount(0); await useMine(page).click(); await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible({ timeout: 10_000 });
});

test("an address edit that did not arrive says so, and every field stays", async ({ page, context }) => {
  const net = await setup(context, page); net.state.addresses = [row({})];
  await page.goto("/customer/"); await page.locator(".ui-where").click(); await page.getByRole("button", { name: "Edit or remove Home" }).click(); await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("House, street, colony, ward").fill("C-99, second floor");
  for (const [l, v] of [["Pin code", "110016"], ["Area or street", "Green Park"]]) if (await page.getByLabel(l).count()) await page.getByLabel(l).fill(v);
  let down = true; await context.route(`${API}/rest/v1/addresses**`, (r) => (down && r.request().method() === "PATCH" ? r.abort("internetdisconnected") : r.fallback()));
  await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByText("No internet. Connect and tap again.")).toBeVisible(); await expect(page.getByLabel("House, street, colony, ward")).toHaveValue("C-99, second floor");
  down = false; await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("dialog", { name: "Edit address" })).toHaveCount(0); expect((net.state.addresses[0] as { house: string }).house).toBe("C-99, second floor");
});

test("Back while an address is being saved: it is in the list, and nothing moves under him", async ({ page, context }) => {
  const net = await setup(context, page); await phoneAt(context, { lat: 28.5901, lng: 77.2601 }); await slow(context, "/rest/v1/addresses**", 2500, "POST"); const was = await (async () => { await page.goto("/customer/"); await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible(); return place(page); })();
  await page.locator(".ui-where").click(); await page.getByRole("button", { name: "Add new address" }).click(); await page.getByRole("button", { name: "Confirm & proceed" }).click({ timeout: 15_000 });
  await page.getByLabel("House, street, colony, ward").fill("Z-1"); for (const [l, v] of [["Pin code", "110016"], ["Area or street", "Hauz Khas"]]) if (await page.getByLabel(l).count()) await page.getByLabel(l).fill(v);
  await page.getByRole("button", { name: "Save address" }).click(); await page.waitForTimeout(300); await page.goBack(); await page.waitForTimeout(300); if (await page.getByRole("region", { name: "Pin map" }).count()) await page.goBack();
  await page.getByRole("button", { name: "Add new address" }).click(); await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible(); await page.waitForTimeout(3500);
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible(); expect(await place(page)).toEqual(was); expect(net.state.addresses).toHaveLength(1);
});

test("a saved address with no house line is not a door: no order leaves before it is asked for", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null }); net.state.addresses = [row({ house: null })]; await phoneAt(context, ME);
  await page.goto("/customer/"); await toBill(page); await page.getByLabel(/Phone number/).fill("9876543210"); await page.getByRole("button", { name: /Confirm on the map/ }).click();
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible(); expect(net.calls.place).toHaveLength(0);
});

test("admin turns Mobile on: a customer on the bill sees nothing of it", async ({ page, context }) => {
  const net = await setup(context, page); net.state.otpLogin = false; await watchBlank(context); await slow(context, "/functions/v1/otp/ready", 2500);
  await page.goto("/customer/"); await toBill(page); await expect(page.getByLabel(/Phone number/)).toBeVisible(); const before = await blanks(page);
  net.state.otpLogin = true; await page.waitForTimeout(11_000); await expect(page.getByLabel(/Phone number/)).toBeVisible(); expect(await blanks(page)).toBe(before);
});

test("admin turns Mobile on while an email is typed: the email stays", async ({ page, context }) => {
  const { net } = await signinSetup(context, page, { email: true, mobile: false, google: false }); await slow(context, "/functions/v1/otp/ready", 2000);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with email" }).click(); await page.getByLabel("Email", { exact: true }).fill("amit@exam"); net.state.otpLogin = true;
  await page.waitForTimeout(12_000); await expect(page.getByLabel("Email", { exact: true })).toHaveValue("amit@exam");
});

for (const known of [false, true]) test(`no internet, then Try again: the ways to sign in are asked afresh (${known ? "a phone that knew Mobile" : "a new phone"})`, async ({ page, context }) => {
  await signinSetup(context, page, { email: false, mobile: true, google: false }); if (known) await context.addInitScript(() => localStorage.setItem("gs-otp-last", "1"));
  let down = true; await context.route(`${API}/**`, (r) => (down ? r.abort("internetdisconnected") : r.fallback()));
  await page.goto("/customer/"); await expect(page.getByText("Could not connect to the internet.")).toBeVisible({ timeout: 15_000 }); await page.waitForTimeout(4500); down = false;
  await page.getByRole("button", { name: "Try again" }).click(); await expect(page.getByRole("button", { name: "Continue with mobile" })).toBeVisible({ timeout: 10_000 }); await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
});

test("the opening never hangs on its logo, and a slow finger presses nothing under it", async ({ page, context }) => {
  await setup(context, page, [], { intro: true }); await context.route("**/brand/lockup-day.webp", () => new Promise(() => undefined));
  await page.goto("/customer/", { waitUntil: "commit" }); await expect(page.locator(".ui-open")).toHaveCount(1); await expect(page.locator(".ui-open")).toHaveCount(0, { timeout: 8000 }); await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
});
test("a finger that stays on the film presses nothing under it", async ({ page, context }) => {
  await setup(context, page, [], { intro: true }); await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(1); await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeAttached({ timeout: 10_000 });
  const b = (await page.getByRole("button", { name: "Add Butter Chicken" }).boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  await expect(page.locator(".ui-open")).toHaveCount(0); await expect(page.getByRole("button", { name: /View bill/ })).toHaveCount(0);
});
test("a first open with no internet does not use up the first film", async ({ page, context }) => {
  await setup(context, page, [], { guest: true, intro: true }); await context.route(`${API}/**`, (r) => r.abort("internetdisconnected"));
  await page.goto("/customer/"); await expect(page.getByText("Could not connect to the internet.")).toBeVisible({ timeout: 15_000 }); await page.waitForTimeout(3000); expect(await page.evaluate(() => localStorage.getItem("gs_intro_seen"))).toBeNull();
});

test("Where you are now is said only while the phone is there", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await context.addInitScript(() => { localStorage.setItem("gs_alerts_asked", "1"); localStorage.setItem("gs-pin", "110016"); localStorage.setItem("gs-place", JSON.stringify({ address: "Where you are now", pin: "110016", lat: 28.5588, lng: 77.2028, house: "", landmark: "", confirmed: false, id: null, near: "Green Park, New Delhi" })); navigator.permissions.query = async () => ({ state: "prompt" }) as PermissionStatus; });
  await page.goto("/customer/"); await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible(); await expect(page.locator(".ui-where")).toContainText("Serving at"); await expect(page.locator(".ui-where")).toContainText("Green Park, New Delhi");
});

test("a phone that answers after Back opens no map over the menu", async ({ page, context }) => {
  await setup(context, page); await context.addInitScript(() => { navigator.geolocation.getCurrentPosition = (ok) => { setTimeout(() => ok({ coords: { latitude: 28.5, longitude: 77.1, accuracy: 20, speed: null } } as GeolocationPosition), 2500); }; });
  await page.goto("/customer/"); await page.locator(".ui-where").click(); await page.getByRole("button", { name: "Use current location" }).click(); await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.waitForTimeout(3500); await expect(page.getByRole("region", { name: "Pin map" })).toHaveCount(0); await expect(page.getByRole("button", { name: /View bill/ })).toBeVisible();
});

test("Back while the code is checked: a yes still signs him in", async ({ page, context }) => {
  const { net } = await signinSetup(context, page, { email: false, mobile: true, google: false }, { verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210" }, delayMs: 1500 } }); await toCode(page);
  await page.getByLabel("Digit 1").pressSequentially("123456"); await page.waitForTimeout(400); net.state.anonymous = false; await page.goBack();
  await expect(page.getByLabel("Mobile", { exact: true })).toHaveCount(0, { timeout: 8000 }); await expect(page.getByRole("button", { name: "Send code" })).toHaveCount(0);
});

test("a searched place confirmed from the bill becomes a recent, never a saved Home", async ({ page, context }) => {
  const net = await firstOpen(context, page); net.state.places = { status: 200, body: { ok: true, results: [{ ...HIT, lat: 28.56, lng: 77.204, pin: "110016" }] } } as never;
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).click(); await page.getByLabel("Search an area or address").fill("sector 14"); await page.getByRole("button", { name: /Sector 14/ }).click();
  await toBill(page); await page.getByLabel(/Phone number/).fill("9876543210"); await page.getByRole("button", { name: /Confirm on the map/ }).click(); await page.getByRole("button", { name: "Confirm & proceed" }).click({ timeout: 15_000 });
  await page.getByLabel("House, street, colony, ward").fill("B-12"); for (const [l, v] of [["Pin code", "110016"], ["Area or street", "Sector 14"]]) if (await page.getByLabel(l).count()) await page.getByLabel(l).fill(v);
  await page.getByRole("button", { name: "Deliver here" }).click(); await expect(page.getByRole("region", { name: "Pin map" })).toHaveCount(0); await expect.poll(() => (net.state.recents as { confirmed: boolean }[]).some((r) => r.confirmed)).toBe(true); expect(net.state.addresses).toHaveLength(0);
});
