// Stage 3 of the locked design: the menu, the filter, the dish, About your food (CUSTOMER-013 to 015).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { order } from "../helpers";
import { NINE } from "../screensSteps";
import { ownLines } from "./only";
import { locked } from "./locked";
import { menu12, MENU12 } from "./menu12";
import { phoneOf } from "./moment";

const PICS = [/icon extra: \d+,\d+ 20×(20|6)/, /icon extra: 28,\d+ 12×12/, /photo (extra|moved|missing)/, /box (missing|extra): \d+,(35|32)\d /, /box extra: 0,\d+ \d+×(116|117|63|64) ground (69,101,78|28,39,64)/];   // the banner's photos and how far its running bar is; looked at by eye
type Net = Awaited<ReturnType<typeof menu12>>;
async function open(context: BrowserContext, page: Page, name: string, change?: (net: Net) => void, orders: object[] = []) {
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}, orders); change?.(net);
  await phoneOf(context, page, name);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0);
  return net;
}
const here = async (page: Page) => { await expect(page.getByRole("button", { name: "Rajma chawal details" })).toBeVisible(); await page.waitForTimeout(700); };
for (const name of ["v3-m-top-d", "v3-m-top-n", "v3-m-360"]) test(`${name}: the menu`, async ({ context, page }) => { await open(context, page, name); await here(page); await locked(page, name, { known: PICS }); });
for (const name of ["v3-m-two-d", "v3-m-two-n"]) test(`${name}: two added, scrolled`, async ({ context, page }) => {
  await open(context, page, name); await here(page); if (name.endsWith("-d")) await page.getByRole("switch", { name: "Veg only, whole menu" }).check(); await page.getByRole("button", { name: "Add Rajma chawal" }).click(); await page.getByRole("button", { name: "More Rajma chawal" }).click();
  await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = 430; }); await page.waitForTimeout(500); await locked(page, name, { known: [...PICS, /0,752 412×98/, /354,737 38×/, /icon missing: 28,143/] });
});
for (const [name, words] of [["zp-013d-d", "chawal"], ["zp-013e-d", "pizza"]]) test(`${name}: search for ${words}`, async ({ context, page }) => { await open(context, page, name); await here(page); await page.getByRole("searchbox", { name: "Search dishes" }).fill(words); await page.waitForTimeout(400); await locked(page, name, { blur: true, known: PICS }); });
for (const name of ["zp-013g-d", "zp-013g-n"]) test(`${name}: the kitchen is closed`, async ({ context, page }) => { await open(context, page, name, (n) => { n.state.kitchens = (n.state.kitchens as object[]).map((k) => ({ ...k, open: false })); }); await here(page); await locked(page, name, { known: [...PICS, /“(Delivery|History|Kadhi chawal details)”/, /0,850 412×65/, /icon extra: \d+,857 24×24/, /box extra: 252,/], below: 700 });
  expect(Math.abs((await page.getByRole("heading", { name: "Thali", exact: true }).boundingBox())!.y - 286)).toBeLessThanOrEqual(4);   // read from the picture: this drawing's measurements hold only its lower part
});
// CR-0197 (#2079): the thali is a normal row, in a first section named Thali
test("CR-0197: the thali is a row in the first section, Thali, with no line under the banner", async ({ context, page }) => {
  await open(context, page, "v3-m-top-d"); await here(page);
  await expect(page.locator(".ui-section h2").first()).toHaveText("Thali");
  await expect(page.locator(".ui-list").first().getByRole("button", { name: /thali details$/i }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Today's thali" })).toHaveCount(0);
});
test("zp-013h-d: the menu is on its way", async ({ context, page }) => { await open(context, page, "zp-013h-d", (n) => { n.state.menu = []; }); await expect(page.getByText("The menu is on its way")).toBeVisible(); await page.waitForTimeout(400); await locked(page, "zp-013h-d", { known: [...PICS, /“(Delivery|History)”/, /0,850 412×65/, /icon extra: \d+,857 24×24/], below: 760 }); });
for (const name of ["zp-014-d", "zp-014-n", "zp-014-s"]) test(`${name}: the filter`, async ({ context, page }) => { await open(context, page, name); await here(page); await page.getByRole("button", { name: "Filter the menu" }).click(); await page.getByLabel("Mains").check(); await page.waitForTimeout(400); await locked(page, name, { below: name.endsWith("s") ? 225 : 498, known: [...PICS, /box extra: 20,\d+ 22×22/] }); });
for (const name of ["zp-015-d", "zp-015-n", "zp-015-s"]) test(`${name}: a dish`, async ({ context, page }) => { await open(context, page, name); await here(page); await page.getByRole("button", { name: "Rajma chawal details" }).click(); await page.waitForTimeout(500); await locked(page, name, { below: name.endsWith("s") ? 390 : 690, known: [...PICS, /button extra: “(Less|More) /] }); });
test("ph-c-food-d: about your food", async ({ context, page }) => { await open(context, page, "ph-c-food-d"); await here(page); await page.getByRole("button", { name: "About your food" }).click(); await page.waitForTimeout(300); await locked(page, "ph-c-food-d", { known: [/7:40/, /icon/, /12×12|27×13|16×16|112×4/, /24×24 (ground 255,255,255|2 )/, /typeface: “FSSAI/, /86,100,90/, /button extra: “Back”/, /box extra: 0,0 412×130/] }); });
for (const name of ["zp-013k-d", "zp-013k-n"]) test(`${name}: slow, the menu seen last`, async ({ context, page }) => {
  const net = await open(context, page, name); await here(page); net.state.menuUp = false; await page.reload(); await expect(page.getByText("GoServe is slow right now. Showing the menu you saw last.")).toBeVisible({ timeout: 15_000 }); await here(page); await locked(page, name, { known: [...PICS, /0,(132|225) 412×/] });
});
for (const name of ["mm-013i-d", "mm-013i-n"]) test(`${name}: an order is on the way`, async ({ context, page }) => {
  const at = new Date(NINE.getTime() - 20 * 60_000).toISOString();
  await open(context, page, name, (n) => { n.state.tracking = { updated_at: NINE.toISOString(), eta_lo_min: 8, eta_late: false, eta_floor_min: null } as never; }, [order("out_for_delivery", at, at)]);
  const back = page.getByRole("button", { name: "Back to menu" }); await page.waitForTimeout(1500); if (await back.count()) await back.first().click();
  await here(page); await expect(page.getByRole("button", { name: "On the way. 8 min. Open the order" })).toBeVisible(); await page.waitForTimeout(400); await locked(page, name, { known: [...PICS, /icon (extra|moved)/] });
});
test("ph-c-foot-d: the end of the menu", async ({ context, page }) => {
  await open(context, page, "ph-c-foot-d"); await here(page); await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = e.scrollHeight; }); await page.waitForTimeout(500);
  await expect(page.getByText("Cooked at Hauz Khas Kitchen · FSSAI 10000000000000")).toBeInViewport(); await page.screenshot({ path: "/tmp/lk/ph-c-foot-d.png" });
});
test("mm-013j-d: grey shapes while the menu loads", async ({ context, page }) => {
  let go = () => undefined as void; const held = new Promise<void>((r) => { go = r; });
  await page.clock.install({ time: NINE }); await menu12(context, page); await phoneOf(context, page, "mm-013j-d");
  await context.route(/\/rest\/v1\/menu_items/, async (r) => { await held; await r.fallback(); });
  await page.goto("/customer/"); await expect(page.locator(".ui-shapes")).toBeVisible({ timeout: 10_000 }); await expect(page.locator(".ui-open")).toHaveCount(0); await page.waitForTimeout(500); await page.screenshot({ path: "/tmp/lk/mm-013j-d.png" });
  await expect(page.getByRole("searchbox", { name: "Search dishes" })).toBeEnabled(); go(); await here(page); await expect(page.locator(".ui-shapes")).toHaveCount(0);
});
for (const name of ["nt-032-dish-d", "nt-032-dish-n", "nt-032-told-d", "nt-032-told-n"]) test(`${name}: a sold-out dish can be waited for`, async ({ context, page }) => {
  const told = name.includes("told");
  await open(context, page, name, (n) => { n.state.menu = MENU12.map((d) => (d.id === "d1" ? { ...d, available: false } : { ...d })); n.state.answers.notice_choices_v1 = { how: true, dishes: told ? ["d1"] : [], open: [] }; }); await here(page);
  await expect(page.getByText(told ? "We will tell you." : "Tell me when it is back")).toBeVisible();
  await page.locator(".ui-tile.sold").evaluate((t) => { document.querySelector(".ui-scroll")!.scrollTop += t.getBoundingClientRect().top - 330; }); await page.waitForTimeout(500);
  const price = await ownLines(page, page.locator(".ui-tile", { hasText: "Kadhi chawal" }).locator("p.ui-price"), { text: "₹100", night: name.endsWith("-n"), font: [17, "600", "DM Mono"], words: [[27, 794, 38, 21], [29, 796, 42, 23]] });
  await locked(page, name, { known: [...price.known, ...PICS, /See below|0,814 412×36|icon missing: 161,824|354,838 38×|363,847 20×3|corner: 0,0 412×152|box (missing|extra): (20,1(32|52) 372|32,165 \d+)×|button extra: “(Tell me when|Remove: |Add Kadhi)/] }); await price.still();   // it is scrolled here: See below stands only before the first scroll (CR-0024); the two answers are buttons
});
