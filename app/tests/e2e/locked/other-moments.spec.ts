// The approved drawings of the way to the bill that no other check looked at (found on 24 Dec 2026): the welcome's words of CR-0188 were locked and still not built, because their drawing stood in no check.
// tests/unit/locked-covered.test.ts now asks that every drawing of these screens is named in a check or on its list, with the reason.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { phoneAt, setup, toDeliverTo, typePlace } from "../helpers";
import { signinSetup, type Calls } from "../signin-steps";
import { NINE, STEPS } from "../screensSteps";
import { tagLines } from "./only";
import { locked, measure } from "./locked";
import { menu12 } from "./menu12";
import { phoneOf, sizeOf } from "./moment";

const NEW_WORDS = [/Hot meals|By continuing|18 or older|“(Terms|and|Privacy|to)”|button.*(Terms|Privacy)/];   // drawn before CR-0188, which has its own check below
const REEL = [/photo (extra|moved|missing)/, /box (missing|extra): \d+,7[78]\d \d+×[34]/];   // the photos lie on each other in the app; how far the running bar is
const photosHere = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-ask img")].every((i) => i.complete && i.naturalWidth > 0));
const gone = (page: Page) => expect(page.locator(".ui-start, .ui-open")).toHaveCount(0, { timeout: 10_000 });
async function welcome(context: BrowserContext, page: Page, name: string, on: { email?: boolean; google?: boolean; mobile?: boolean } = {}, initial: Partial<Calls> = {}) {
  const r = await signinSetup(context, page, { email: !!on.email, google: !!on.google, mobile: on.mobile ?? true, size: sizeOf(name) }, initial);
  await phoneOf(context, page, name);
  return r;
}

test("ph-c-002-d: the welcome says what is brought, not in how many minutes, and asks for 18 (CR-0188)", async ({ context, page }) => {
  await welcome(context, page, "ph-c-002-d"); await page.goto("/customer/"); await gone(page); await photosHere(page);
  const m = await measure(page), sub = m.text.find((t) => t.x === "Hot meals, brought to your door")!, terms = m.text.find((t) => t.x.startsWith("I am 18 or older and I agree to"))!, last = m.text.find((t) => t.x === "Privacy")!;
  const near = (a: number, b: number) => expect(Math.abs(a - b), `${a} is not ${b}`).toBeLessThanOrEqual(4);
  near(sub.b[0], 20); near(sub.b[1], 77); near(sub.b[2], 200.9); expect(sub.f.slice(0, 3)).toEqual([15, "400", "Anek Latin"]);
  near(terms.b[0], 65.6); near(terms.b[1], 808); near(last.b[0] + last.b[2], 346.4); expect(terms.f.slice(0, 3)).toEqual([14, "400", "Anek Latin"]);
  expect(m.text.some((t) => /20 min/.test(t.x))).toBe(false);
});
// The reel (story 2052): a slide stands 3200 ms of the test's clock, its caption fades in over 700 ms of real time. Step the clock until the wanted caption has just come up.
// Both steps are bounded (200 × 200 ms of the test clock) and fail if the old caption stays or the wanted one never comes.
const showing = (page: Page) => page.evaluate(() => document.querySelector(".ui-reel-cap")?.textContent ?? "");
async function comesUp(page: Page, line: string) {
  for (let k = 0; k < 200 && (await showing(page)).includes(line); k++) await page.clock.runFor(200);   // one already up may be half over
  expect(await showing(page), "the old caption left").not.toContain(line);
  for (let k = 0; k < 200 && !(await showing(page)).includes(line); k++) await page.clock.runFor(200);
  expect(await showing(page), "the wanted caption came").toContain(line);
}
for (const name of ["v3-r1", "v3-r2", "v3-r3", "v3-r4", "v3-r5"]) test(`${name}: a photo of the kitchen reel`, async ({ context, page }) => {
  await page.clock.install(); await welcome(context, page, name); await page.goto("/customer/"); await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible(); await page.clock.runFor(6_000); await gone(page); await photosHere(page);
  const line = { "v3-r1": "Tadka, the moment you order", "v3-r2": "Rotis, puffed on the flame", "v3-r3": "Rotis, puffed on the flame", "v3-r4": "Dal, poured hot", "v3-r5": "Packed, and on its way" }[name];
  const strength = () => page.getByText(line ?? "").evaluate((e) => { let o = 1; for (let x: Element | null = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return o; });
  if (line) {
    await comesUp(page, line);
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);   // the slide stays; the fade is CSS and runs on in real time
    expect(await showing(page), "the wanted caption is still up after the pause").toContain(line);
    await expect.poll(() => page.locator(".ui-reel-cap").evaluate((e) => e.getAnimations().every((a) => a.playState === "finished")), { timeout: 5_000 }).toBe(true);
    expect(await strength()).toBeGreaterThan(0.98);
  }
  const moment = () => page.evaluate(() => [Date.now(), document.querySelector(".ui-reel > img.on")?.getAttribute("src"), document.querySelector(".ui-reel-cap")?.textContent]);
  const before = await moment();
  if (line) expect(before[2], "the wanted caption is the one measured").toContain(line);
  await locked(page, name, { known: [...NEW_WORDS, ...REEL, /Hot at your door/, ...(line ? [] : [/words (missing|extra)/])] });   // the last line lost its minutes with CR-0188
  expect(await moment(), "the slide and the clock stood still while it was measured").toEqual(before);
});
for (const name of ["mm-002f-d", "mm-002f-n"]) test(`${name}: signed out, the bill is kept`, async ({ context, page }) => {
  const net = await setup(context, page); net.state.googleLogin = false; net.state.emailLogin = false; net.state.otpLogin = true; await phoneOf(context, page, name); await context.addInitScript(() => localStorage.setItem("gs-otp-gate", "1"));
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.getByLabel("Phone").fill("9876543210");
  net.state.anonymous = true; await page.evaluate(() => { localStorage.setItem("gs-device-user", "owner"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
  await page.getByRole("button", { name: /Place order/ }).click(); await photosHere(page);
  await expect(page.getByText("You were signed out. Your bill is kept.")).toBeVisible(); await locked(page, name, { known: [...NEW_WORDS, ...REEL, /Rotis|Made when|Tadka|Cooked fresh/] });
});
test("v3-002-google: Google alone", async ({ context, page }) => {
  await welcome(context, page, "v3-002-google", { google: true, mobile: false }); await page.goto("/customer/"); await gone(page); await photosHere(page); await locked(page, "v3-002-google", { known: [...NEW_WORDS, ...REEL, /icon (missing|extra|moved)/, /“Continue with Google” by -7/] });   // Google's mark is a file here and lines there; both stand in the middle
});
test("v3-003-w-n: the number is on its way", async ({ context, page }) => {
  await welcome(context, page, "v3-003-w-n"); await context.route("**/functions/v1/otp/send", () => new Promise(() => undefined)); await page.goto("/customer/"); await gone(page);
  await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await photosHere(page); await page.getByRole("button", { name: "Send code" }).click(); await page.waitForTimeout(500);
  await locked(page, "v3-003-w-n", { known: [/box (missing|extra): \d+,8[89]\d \d+×[34]/] });
});
test("v3-004-w-n: the code is being checked", async ({ context, page }) => {
  await welcome(context, page, "v3-004-w-n"); await context.route("**/functions/v1/otp/verify", () => new Promise(() => undefined)); await page.goto("/customer/"); await gone(page);
  await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await photosHere(page); await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Digit 1").pressSequentially("472901"); await page.waitForTimeout(500);
  await locked(page, "v3-004-w-n", { known: [/box (missing|extra): \d+,8[89]\d \d+×[34]/, /\d+ sec/, /words missing: “\d”/, /(box|button) extra: .*\d+,703 5[56]×56/] });   // the drawing has the digits as words, the app in fields: read by the line below
  expect(await page.getByLabel("Digit 1").evaluate((e) => { const c = getComputedStyle(e); return [c.fontSize, c.fontWeight, c.fontFamily.includes("DM Mono"), (e as HTMLInputElement).value]; })).toEqual(["22px", "600", true, "4"]);
});
for (const name of ["v3-nonet-d", "v3-nonet-n"]) test(`${name}: a new phone with no internet`, async ({ context, page }) => {
  await welcome(context, page, name); await context.route("https://test.supabase.co/**", (r) => r.abort("internetdisconnected")); await page.goto("/customer/");
  await expect(page.getByText("Could not connect to the internet.")).toBeVisible({ timeout: 15_000 }); await gone(page); await locked(page, name, { known: [/edge: 149,572/] });   // an edge of the ground's own colour: nothing to see
});
for (const name of ["mm-007f-d", "mm-007f-n"]) test(`${name}: the alerts did not turn on`, async ({ context, page }) => {
  await setup(context, page, [], { pin: null, alerts: true }); await phoneOf(context, page, name); await context.addInitScript(() => { if (typeof Notification === "undefined") (window as unknown as { Notification: unknown }).Notification = function () {}; Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); Notification.requestPermission = async () => { throw new Error("no answer"); }; });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText("Alerts are not on yet. Try again.")).toBeVisible(); await page.waitForTimeout(1300); await locked(page, name, { known: [/photo extra/] });
});
test("v3-sl-w-n: Tell me is on its way", async ({ context, page }) => {
  await setup(context, page, [], { pin: null }); await phoneOf(context, page, "v3-sl-w-n"); await page.goto("/customer/"); await typePlace(page, "110099", "Sector 62, Noida, Uttar Pradesh 201301"); await expect(page.getByRole("heading", { name: "We don't reach here yet" })).toBeVisible(); await page.waitForTimeout(1300);
  await context.route("**/rest/v1/rpc/area_request_add_v2", () => new Promise(() => undefined)); await page.getByRole("button", { name: "Tell me when you come here" }).click(); await page.waitForTimeout(500);
  await locked(page, "v3-sl-w-n", { known: [/photo (moved|missing|extra)/, /box (missing|extra): \d+,8[89]\d \d+×[34]/] });
});
for (const name of ["v3-m-here-d", "v3-m-here-n"]) test(`${name}: the menu where the phone stands`, async ({ context, page }) => {
  await page.clock.install({ time: NINE }); const net = await menu12(context, page, { pin: null }); net.state.addresses = []; net.state.nearPin = "110016"; net.state.geocode = { status: 200, body: { ok: true, address: "Green Park, New Delhi, Delhi 110016", pin: "110016", locality: "Green Park", town: "New Delhi" } }; await phoneAt(context, { lat: 28.5588, lng: 77.2028 }); await phoneOf(context, page, name);
  await page.goto("/customer/"); await gone(page); await page.getByRole("button", { name: "Use my current location" }).click(); await expect(page.getByRole("button", { name: "Rajma chawal details" })).toBeVisible({ timeout: 10_000 }); await page.waitForTimeout(700);
  await locked(page, name, { known: PICS });
});
const PICS = [/icon extra: \d+,\d+ 20×(20|6)/, /icon extra: 28,\d+ 12×12/, /photo (extra|moved|missing)/, /box (missing|extra): \d+,(35|32)\d /, /box extra: 0,\d+ \d+×(116|117|63|64) ground (69,101,78|28,39,64)/];
test("v3-m-scroll-d: the menu, scrolled", async ({ context, page }) => {
  await page.clock.install({ time: NINE }); await menu12(context, page); await phoneOf(context, page, "v3-m-scroll-d"); await page.goto("/customer/"); await gone(page); await expect(page.getByRole("button", { name: "Rajma chawal details" })).toBeVisible(); await page.waitForTimeout(700); await page.getByRole("switch", { name: "Veg only, whole menu" }).check();
  await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = 430; }); await page.waitForTimeout(500); await locked(page, "v3-m-scroll-d", { known: [...PICS, /“Breakfast”/, /icon missing: 28,143/] });   // a sample of the next group; the ends of the list differ by the test's dishes
});
const MAP = [/(photo|icon) (extra|missing|moved|colour)/, /“(Ola Maps|© OpenStreetMap contributors|·)”/, /extra: “?(OpenStreetMap|©)/, /GoServe Kitchen/, /18×18|118×24|box extra: \d+,\d+ (197|269)×20/, /(Ola Maps|OpenStreetMap)/];
const SAMPLE = [...MAP.filter((r) => !/Kitchen|118×24/.test(r.source)), /18×18|box extra: \d+,\d+ (197|269)×20/];   // for the screens that name the tag by its element
async function map(context: BrowserContext, page: Page, name: string) {
  const net = await setup(context, page, []); await phoneOf(context, page, name);
  net.state.geocode = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
  net.state.kitchens = (net.state.kitchens as object[]).map((k) => ({ ...k, lat: 28.5917, lng: 77.26065 }));
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.59, longitude: 77.26 });
  await page.goto("/customer/"); await gone(page); await toDeliverTo(page);
  return net;
}
for (const name of ["mm-009c-d", "mm-009c-n"]) test(`${name}: the place could not be checked`, async ({ context, page }) => {
  await map(context, page, name); await context.route("**/functions/v1/serviceability**", (r) => r.fulfill({ status: 502, headers: { "access-control-allow-origin": "*" }, body: "{}" })); await page.getByRole("button", { name: "Add new address" }).click();
  await expect(page.getByText("We could not check this place. Try again.")).toBeVisible({ timeout: 15_000 }); await page.waitForTimeout(900); const tag = await tagLines(page, name.endsWith("-n"), 209, 304); await locked(page, name, { known: [...SAMPLE, ...tag.known, /“Try again”/, /20,839 372×56|21,840 370×54/] }); await tag.still();   // the board drew a small button's letters; the main button is 18 px everywhere (CR-0079)
});
for (const name of ["v3-010-w-d", "v3-010-w-n"]) test(`${name}: the address is being saved`, async ({ context, page }) => {
  await map(context, page, name); await page.getByRole("button", { name: "Add new address" }).click(); await page.waitForTimeout(1300); await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.getByLabel("House, street, colony, ward").fill("Gali No 3, Chowk Ke Paas"); await page.getByLabel("Landmark (optional)").fill("Near The Park Gate");
  await context.route("**/rest/v1/addresses**", (r) => (r.request().method() === "GET" ? r.fallback() : new Promise(() => undefined))); await page.getByRole("button", { name: "Save address" }).click(); await page.waitForTimeout(500);
  await locked(page, name, { blur: true, known: [...MAP, /box (missing|extra): \d+,8[89]\d \d+×[34]/] });
});
for (const name of ["mm-019n-d", "mm-019n-n"]) test(`${name}: a search that finds nothing`, async ({ context, page }) => {
  await page.clock.install({ time: NINE }); await phoneOf(context, page, name); await STEPS["deliver-recents"](context, page, "/customer/");
  await page.getByRole("searchbox").fill("zzqx"); await page.waitForTimeout(1200); await expect(page.getByText("No place found")).toBeVisible(); await page.waitForTimeout(300); await locked(page, name, { blur: true });
});
test("v3-010-next, v3-010-done: the keyboard walks him through the address (CR-0070)", async ({ context, page }) => {
  await map(context, page, "v3-010-d"); await page.getByRole("button", { name: "Add new address" }).click(); await page.waitForTimeout(1300); await page.getByRole("button", { name: "Confirm & proceed" }).click();
  const house = page.getByLabel("House, street, colony, ward"), landmark = page.getByLabel("Landmark (optional)");
  const keys = (l: typeof house) => l.evaluate((e) => [e.getAttribute("enterkeyhint"), e.getAttribute("spellcheck"), e.getAttribute("autocorrect"), e.getAttribute("autocapitalize")]);
  expect(await keys(house)).toEqual(["next", "false", "off", "words"]); expect(await keys(landmark)).toEqual(["done", "false", "off", "words"]);
  await house.fill("gali no 3, chowk ke paas"); await house.press("Enter"); await expect(landmark).toBeFocused();
  await landmark.press("Enter"); await expect(landmark).not.toBeFocused(); await expect(house).toHaveValue("gali no 3, chowk ke paas"); await expect(page.getByRole("button", { name: "Save address" })).toBeVisible();
});
test("v3-stall-d: the start takes longer than usual (CR-0001, CR-0045, CR-0046)", async ({ context, page }) => {
  await welcome(context, page, "v3-stall-d"); await context.route("https://test.supabase.co/**", () => new Promise(() => undefined)); await page.goto("/customer/");
  await expect(page.getByText("This is taking longer than usual.")).toBeVisible({ timeout: 15_000 }); await page.waitForTimeout(400);
  await locked(page, "v3-stall-d", { known: [/button extra: “Try again”|words extra: “Try again”/, /photo|icon/, /122,59,32|box extra: 149,57\d 114×44|: 147,575 118×48/] });   // the walnut dashes are the board's mark of the touch area; the button stands in the picture and not in its measurements
  const again = (await page.getByRole("button", { name: "Try again" }).boundingBox())!; expect(Math.abs(again.x - 147.2)).toBeLessThanOrEqual(4); expect(Math.abs(again.y + again.height / 2 - 599.2)).toBeLessThanOrEqual(4);
});
