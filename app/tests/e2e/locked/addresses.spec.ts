// Stage 2 of the locked design: the map, the address, where should we deliver, location is blocked, your addresses (CUSTOMER-009, 010, 017 to 020).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { setup, toDeliverTo } from "../helpers";
import { NINE, STEPS } from "../screensSteps";
import { exact, tagLines, V3B_MISSING } from "./only";
import { locked } from "./locked";
import { phoneOf } from "./moment";

const GEO = { status: 200, body: { ok: true, address: "Sample Garden Colony, Sample Road, Sampletown, Sample State 900001", pin: "900001", locality: "Sample Garden Colony", town: "Sampletown" } };
const MAP = [/(photo|icon) (extra|missing|moved|colour)/, /“(Ola Maps|© OpenStreetMap contributors|·)”/, /extra: “?(OpenStreetMap|©)/, /GoServe Kitchen/, /18×18|118×24|box extra: \d+,\d+ (197|269)×20/, /(Ola Maps|OpenStreetMap)/];   // the map's own pictures, and its credit line, which stays until the map is Google's (CR-0100)
const SAMPLE = [...MAP.filter((r) => !/Kitchen|118×24/.test(r.source)), /18×18|box extra: \d+,\d+ (197|269)×20/];   // for the screens that name the tag by its element
async function at9(context: BrowserContext, page: Page, name: string) { await page.clock.install({ time: NINE }); await phoneOf(context, page, name); }
async function map(context: BrowserContext, page: Page, name: string) {
  const net = await setup(context, page, []);
  await phoneOf(context, page, name);
  net.state.geocode = GEO;
  net.state.kitchens = (net.state.kitchens as object[]).map((k) => ({ ...k, lat: 28.5917, lng: 77.26065 }));
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.59, longitude: 77.26 });
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0, { timeout: 10_000 });
  await toDeliverTo(page); await page.getByRole("button", { name: "Add new address" }).click();
  await expect(page.getByRole("button", { name: "Confirm & proceed" })).toBeVisible(); await page.waitForTimeout(1300);
  return net;
}
for (const name of ["v3-009-d", "v3-009-n", "v3b-009-360"]) test(`${name}: the pin map`, async ({ context, page }) => { await map(context, page, name);
  if (name !== "v3b-009-360") return locked(page, name, { known: MAP });
  const tag = await tagLines(page, false, 183, 167, [234.2, 176, 97.7, 15]);   // the drawing has the tag at another sample place
  await locked(page, name, { known: [...SAMPLE, ...tag.known, exact(V3B_MISSING)] }); await tag.still(); });   // where the kitchen stands on the drawing's map is a sample
test("v3-009-far: from far away it asks to zoom in", async ({ context, page }) => {
  await map(context, page, "v3-009-far");
  const cdp = await context.newCDPSession(page);   // two fingers close on the map
  const two = (d: number) => [{ x: 206, y: 440 - d }, { x: 206, y: 440 + d }];
  for (let k = 0; k < 2; k++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two(190) }); for (let d = 170; d >= 40; d -= 10) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: two(d) }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(700); }
  await page.waitForTimeout(900);
  await locked(page, "v3-009-far", { known: MAP });
});
for (const name of ["mm-009b-d", "mm-009b-n"]) test(`${name}: we don't reach here yet`, async ({ context, page }) => {
  const net = await map(context, page, name); net.state.serve = { status: 200, body: { ok: true, serviceable: false, request_here: true, kitchens: [] } }; await page.getByRole("button", { name: "Confirm & proceed" }).click(); await expect(page.getByText("We don't reach here yet")).toBeVisible(); const tag = await tagLines(page, name.endsWith("-n"), 209, 304); await locked(page, name, { known: [...SAMPLE, ...tag.known] }); await tag.still();
});
const sheetUp = async (page: Page) => { await expect(page.locator(".ui-open")).toHaveCount(0); await page.waitForTimeout(600); };
const details = async (context: BrowserContext, page: Page, name: string, landmark: string) => { await map(context, page, name); await page.getByRole("button", { name: "Confirm & proceed" }).click(); await page.getByLabel("House, street, colony, ward").fill("Gali No 3, Chowk Ke Paas"); await page.getByLabel("Landmark (optional)").fill(landmark); await page.waitForTimeout(600); };
for (const [name, l] of [["v3-010-d", "Near The Park Gate"], ["v3-010-n", ""]]) test(`${name}: the address`, async ({ context, page }) => { await details(context, page, name, l); await locked(page, name, { blur: true, known: MAP }); });

for (const name of ["zp-017a-d", "zp-017b-d"]) test(`${name}: where should we deliver`, async ({ context, page }) => { await at9(context, page, name); await STEPS[name === "zp-017a-d" ? "menu-far" : "menu-far-not-served"](context, page, "/customer/"); await sheetUp(page); await locked(page, name, { below: 740 }); });
for (const name of ["zp-018-d", "zp-018-n", "zp-018-s"]) test(`${name}: location is blocked`, async ({ context, page }) => { await at9(context, page, name); await STEPS["location-off"](context, page, "/customer/"); await sheetUp(page); await locked(page, name, { below: name.endsWith("s") ? 215 : 495, known: [/[“ ](Selected|Home|Office|Z-900|Park|2nd|stand|Sample|View all)/, /(box|icon) /, /›/] }); });
for (const [name, step] of [["zp-019-d", "deliver-recents"], ["zp-019-n", "deliver-recents"], ["zp-019-s", "deliver-recents"], ["mm-019b-d", "deliver-to-search"], ["mm-019b-n", "deliver-to-search"], ["mm-019d-d", "deliver-removed"], ["mm-019d-n", "deliver-removed"], ["mm-019e-d", "deliver-empty"], ["mm-019e-n", "deliver-empty"], ["mm-019g-d", "deliver-all"]] as const) test(`${name}: your addresses (${step})`, async ({ context, page }) => {
  await at9(context, page, name); await STEPS[step](context, page, "/customer/"); await page.waitForTimeout(500); await locked(page, name, { blur: true, known: [/\d km/] });   // the drawing's distances are samples; the test data stands elsewhere
});
for (const name of ["zp-020-d", "zp-020-n"]) test(`${name}: edit or remove`, async ({ context, page }) => { await at9(context, page, name); await STEPS["deliver-recents"](context, page, "/customer/"); await page.getByRole("button", { name: "Edit or remove Home" }).click(); await page.waitForTimeout(500); await locked(page, name, { below: 740 }); });
