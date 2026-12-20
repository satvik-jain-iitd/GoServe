// Design review, cards CR-0027 to CR-0044 (owner, 10 and 11 Dec 2026): SCREEN-007 Order alerts, 008 Where does the food go?, 009 Pin map, 010 Address details.
// Each test names its card. Every one of them fails on the build before these cards.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup, phoneLoc, type Loc } from "./helpers";

const TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vg+AAVYAqhyXHCrAAAAAElFTkSuQmCC", "base64");
const NOMI = { address: { road: "Lajpat Nagar II", city: "New Delhi", state: "Delhi", postcode: "110016", country: "India" } };
const GEO = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
type Phone = { answer?: "granted" | "denied" | "never"; push?: "ok" | "fail" };

async function night(context: BrowserContext) { await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } }); }
async function phone(context: BrowserContext, p: Phone = {}) {
  await context.addInitScript((q) => {
    const w = window as unknown as { Notification: unknown; PushManager: unknown };
    if (typeof Notification === "undefined") w.Notification = function () {};
    let perm = "default";
    Object.defineProperty(Notification, "permission", { get: () => perm, configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = () => { if (q.answer === "never") return new Promise(() => undefined); perm = q.answer ?? "denied"; return Promise.resolve(perm); };
    if (q.push) {
      const sub = { endpoint: "https://push.example/abc", unsubscribe: async () => true, toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } }) };
      const fake = { pushManager: { getSubscription: async () => null, subscribe: async () => { if (q.push === "fail") throw new Error("push service down"); return sub; } } };
      if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
      w.PushManager = function () {};
    }
  }, p);
}
async function alertsStep(page: Page, context: BrowserContext, p: Phone = {}) {
  await setup(context, page, [], { pin: null }); await phone(context, p);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Turn on alerts" }).waitFor();
}
async function askStep(page: Page, context: BrowserContext, loc?: Loc) {
  const net = await setup(context, page, [], { pin: null });
  await context.route("https://nominatim.openstreetmap.org/reverse**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(NOMI) }));
  if (loc) await phoneLoc(page, loc);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Search for my address" }).waitFor();
  return net;
}
async function map(page: Page, context: BrowserContext, geocode: { status: number; body: object } = GEO) {
  const net = await setup(context, page, [], { pin: null }); net.state.geocode = geocode;
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: TILE }));
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.5377, longitude: 77.2532 });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Use my current location" }).click();
  await page.getByRole("button", { name: "Confirm & proceed" }).waitFor();
  return net;
}
async function details(page: Page, context: BrowserContext, geocode: { status: number; body: object } = GEO) {
  await map(page, context, geocode);
  await expect(page.getByRole("button", { name: "Confirm & proceed" })).toBeEnabled();
  await page.getByRole("button", { name: "Confirm & proceed" }).click();
  await page.getByRole("dialog", { name: "Address details" }).waitFor();
}
const sheet = (page: Page) => page.getByRole("dialog", { name: "Address details" });

test.describe("SCREEN-007 Order alerts", () => {
  test("CR-0027 in Night the bell on the lime disc is drawn in the lime button's dark ink", async ({ page, context }) => {
    await night(context); await alertsStep(page, context);
    const c = await page.locator(".ui-bellbadge").evaluate((e) => [getComputedStyle(e).color, getComputedStyle(document.querySelector(".ui-btn.big:not(.ghost)")!).color]);
    expect(c[0]).toBe(c[1]);
  });
  test("CR-0028 a set-up that fails after Allow keeps the step and says so", async ({ page, context }) => {
    await alertsStep(page, context, { answer: "granted", push: "fail" });
    await page.getByRole("button", { name: "Turn on alerts" }).click();
    await expect(page.getByRole("group", { name: "Order alerts" }).getByRole("alert")).toHaveText("Could not turn alerts on. Try again in a minute.");
    await expect(page.getByRole("heading", { name: "Get order alerts" })).toBeVisible();
    await page.getByRole("button", { name: "I'll check the app myself" }).click();
    await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible();
  });
  test("CR-0029 while the phone is asked, Turn on alerts keeps its words and shows the bar; the other button rests", async ({ page, context }) => {
    await alertsStep(page, context, { answer: "never" });
    await page.getByRole("button", { name: "Turn on alerts" }).click();
    const on = page.getByRole("button", { name: "Turn on alerts" });
    await expect(on).toHaveAttribute("aria-busy", "true");
    await expect(on.locator(".ui-busy-bar")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "I'll check the app myself" })).toHaveClass(/ui-rest/);
  });
  test("CR-0030 on a short phone the bell sits midway between the two lines", async ({ page, context }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await alertsStep(page, context);
    const [why, bell, later] = await Promise.all([".ui-slip-why", ".ui-bellbadge", ".ui-slip-later"].map((s) => page.locator(s).boundingBox()));
    const above = bell!.y - (why!.y + why!.height), below = later!.y - (bell!.y + bell!.height);
    expect(below).toBeGreaterThanOrEqual(8);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(16);
  });
  test("CR-0031 the sample shows the real alert's words and the line says settings", async ({ page, context }) => {
    await alertsStep(page, context);
    await expect(page.locator(".ui-alert-sample")).toContainText("Your rider is at your door.");
    await expect(page.getByText("You can turn this on later in settings.")).toBeVisible();
  });
});

test.describe("SCREEN-008 Where does the food go?", () => {
  test("CR-0032 while the phone finds the place, the button keeps its words and shows the bar; Search rests", async ({ page, context }) => {
    await askStep(page, context, { perm: "granted", pos: "never" });
    await page.getByRole("button", { name: "Use my current location" }).click();
    await expect(page.getByRole("button", { name: "Use my current location" })).toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("button", { name: "Finding you…" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Search for my address" })).toHaveClass(/ui-rest/);
  });
  test("CR-0033 no internet, then Try again: the step stays while it reads again", async ({ page, context }) => {
    await askStep(page, context, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } });
    await page.route("https://test.supabase.co/rest/v1/kitchens**", (r) => r.abort("internetdisconnected"));
    await page.getByRole("button", { name: "Use my current location" }).click();
    const confirm = page.getByRole("button", { name: "Confirm & proceed" }); await confirm.waitFor(); await expect(confirm).toBeEnabled(); await confirm.click();
    await page.getByLabel("House, street, colony, ward").fill("B-12"); await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: "Try again" }).click();
    for (let i = 0; i < 6; i++) { await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible(); await page.waitForTimeout(250); }
  });
  test("CR-0034 finding the kitchen that does not answer says so after 4 s and offers Try again", async ({ page, context }) => {
    await askStep(page, context, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } });
    await page.getByRole("button", { name: "Use my current location" }).click();
    const confirm = page.getByRole("button", { name: "Confirm & proceed" }); await confirm.waitFor(); await expect(confirm).toBeEnabled();
    await page.route("https://test.supabase.co/rest/v1/kitchens**", async () => { await new Promise(() => undefined); });
    await confirm.click(); await page.getByLabel("House, street, colony, ward").fill("B-12"); await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByRole("heading", { name: "Finding your kitchen" })).toBeVisible();
    await expect(page.getByText("This is taking longer than usual.")).toBeVisible({ timeout: 6000 });
    await expect(page.getByText("Check your network, then try again.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
  test("CR-0035 at 360 x 780 the pin is left out while the reason box shows", async ({ page, context }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await askStep(page, context, { perm: "denied", pos: 1 });
    await page.getByRole("button", { name: "Use my current location" }).click();
    await page.locator(".ui-loc-note").waitFor();
    await expect(page.locator(".ui-pinbadge")).toBeHidden();
  });
});

test.describe("SCREEN-009 Pin map", () => {
  test("CR-0036 the strip is there from the first frame and says it is checking; nothing above the button moves", async ({ page, context }) => {
    await context.route("**/functions/v1/serviceability**", async (r) => { await new Promise((go) => setTimeout(go, 1500)); await r.fallback(); });
    await map(page, context);
    await expect(page.getByText("Checking this place…")).toBeVisible();
    const before = (await page.getByRole("button", { name: "Current Location" }).boundingBox())!.y;
    await expect(page.getByText("We deliver here", { exact: true })).toBeVisible({ timeout: 6000 });
    expect(Math.round((await page.getByRole("button", { name: "Current Location" }).boundingBox())!.y)).toBe(Math.round(before));
  });
  test("CR-0036 while the map is moved the strip says Checking this place…", async ({ page, context }) => {
    await map(page, context);
    await expect(page.getByText("We deliver here", { exact: true })).toBeVisible();
    const m = (await page.getByRole("application", { name: "Map" }).boundingBox())!;
    await page.mouse.move(m.x + m.width / 2, m.y + 220); await page.mouse.down(); await page.mouse.move(m.x + m.width / 2 + 120, m.y + 290, { steps: 8 });
    await expect(page.getByText("Checking this place…")).toBeVisible();
    await page.mouse.up();
    await expect(page.getByText("We deliver here", { exact: true })).toBeVisible({ timeout: 5000 });
  });
  test("CR-0037 Back from the search opened on the location step returns to that step", async ({ page, context }) => {
    await askStep(page, context);
    await page.getByRole("button", { name: "Search for my address" }).click();
    await expect(page.getByRole("searchbox", { name: "Search an area or address" })).toBeVisible();
    await page.getByRole("button", { name: "Back" }).first().click();
    await expect(page.getByRole("heading", { name: "Where does the food go?" })).toBeVisible();
  });
});

test.describe("SCREEN-010 Address details", () => {
  test("CR-0039 the cursor waits in the house field", async ({ page, context }) => {
    await details(page, context);
    await expect(sheet(page).getByLabel("House, street, colony, ward")).toBeFocused();
  });
  test("CR-0040 the address under the place name takes up to 2 lines", async ({ page, context }) => {
    await page.setViewportSize({ width: 360, height: 800 }); await details(page, context);
    const lines = await sheet(page).locator(".ui-pinmap-where-words span").evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || "20")));
    expect(lines).toBe(2);
  });
  test("CR-0041 Home, Office and Other are 44 px tall", async ({ page, context }) => {
    await details(page, context);
    for (const n of ["Home", "Office", "Other"]) expect(Math.round((await sheet(page).getByRole("button", { name: n }).boundingBox())!.height)).toBeGreaterThanOrEqual(44);
  });
  test("CR-0042 the pin code takes digits only", async ({ page, context }) => {
    await details(page, context, { status: 503, body: { ok: false } });
    await sheet(page).getByLabel("Pin code").fill("12a4");
    await expect(sheet(page).getByLabel("Pin code")).toHaveValue("124");
  });
  test("CR-0043 no what-is-missing line, and the sheet keeps its height when the house is typed", async ({ page, context }) => {
    await details(page, context);
    await expect(sheet(page).locator(".ui-reason")).toHaveCount(0);
    const before = (await sheet(page).boundingBox())!.y;
    await sheet(page).getByLabel("House, street, colony, ward").fill("B-12, ground floor");
    await expect(sheet(page).getByRole("button", { name: "Save address" })).toBeEnabled();
    expect(Math.round((await sheet(page).boundingBox())!.y)).toBe(Math.round(before));
  });
  test("CR-0044 at 320 x 568 the sheet keeps 8 px or more under the map's Back", async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 568 }); await details(page, context);
    const back = (await page.getByRole("button", { name: "Back" }).first().boundingBox())!;
    expect((await sheet(page).boundingBox())!.y).toBeGreaterThanOrEqual(back.y + back.height + 8);
    const save = (await sheet(page).getByRole("button", { name: "Save address" }).boundingBox())!;
    expect(save.y + save.height).toBeLessThanOrEqual(568);
  });
});
