// Stage 5 of the locked design: the whole kitchen app (KITCHEN-034 to 042, the moments between them, and what customers said).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { order, setup } from "/home/claude/gs-fix/app/tests/e2e/helpers";
import { NINE } from "/home/claude/gs-fix/app/tests/e2e/screensSteps";
import { locked, ref, type Options } from "/home/claude/gs-fix/app/tests/e2e/locked/locked";
import { phoneOf } from "/home/claude/gs-fix/app/tests/e2e/locked/moment";
import { inOurApp } from "/home/claude/gs-fix/app/tests/e2e/shell";

const PHONE = /“7:40”|box missing: 150,902|icon missing: \d+,1\d |box extra: 0,(0|108) 412×|edge: 206,828|button extra: “(Later|Go online|Ring once|Set: )/;   // Set up this phone: the drawing has the phone's own bars and its buttons are painted

type Net = Awaited<ReturnType<typeof setup>>;
const at = (min: number) => new Date(NINE.getTime() + min * 60_000).toISOString(), id = (n: string) => `${n}-1111-4222-8333-444444444444`;
const it = (name: string, qty: number) => ({ menu_item_id: name, name, qty, price_paise: 11000 });
const O = (n: string, st: string, ago: number, items: object[], o: object = {}) => ({ ...order(st, at(-ago), at(-ago)), id: id(n), items, instructions: null, ...o });
const NEW1 = O("7c41e9a2", "placed", 6, [it("Veg thali", 2), it("Rajma chawal", 1)], { instructions: "Less spicy please. No onion." }), NEW2 = O("7c42b0d1", "placed", 1, [it("Chhole chawal", 1)]);
const COOK1 = O("7c3e02cc", "preparing", 11, [it("Kadhi chawal", 1), it("Khichdi", 1)], { instructions: "Extra papad please.", accepted_at: at(-10.3), ready_by: at(4) }), COOK2 = O("7c3f11a8", "accepted", 8, [it("Rajma chawal", 2), it("Veg thali", 1)], { accepted_at: at(-7), ready_by: at(9) });
const READY = O("7c3d77e0", "ready", 21, [it("Veg thali", 1)], { rider_id: "r-1" });
const DONE = Array.from({ length: 12 }, (_, i) => O(`8a${String(i).padStart(2, "0")}aaaa`, "delivered", 30 + i, [it("Poha", 1)], { rider_id: "r-1", paid_by: "cash", total_paise: i ? 18500 : 12500, delivered_at: at(-20 - i), cash_handed_at: i < 2 ? null : at(-5) }));
const DISHES = ["Veg thali", "Rajma chawal", "Chhole chawal", "Kadhi chawal", "Khichdi", "Aloo paratha", "Besan cheela", "Uttapam", "Litti chokha", "Poha"];
const SAID = { orders: 38, food: 4.6, better: [{ reason: "cold", n: 4, dish: "Rajma chawal", dish_n: 3 }, { reason: "bigger", n: 3, dish: null, dish_n: null }, { reason: "packing", n: 2, dish: null, dish_n: null }], loved: [{ reason: "taste", n: 21 }, { reason: "hot", n: 14 }],
  words: [{ stars: 2, words: "The rice was cold.", dish: "Rajma chawal", reason: "cold", at: at(-1000) }, { stars: 3, words: "Dal had leaked in the bag.", dish: "Khichdi", reason: "packing", at: at(-1200) }, { stars: 5, words: "Just like home.", dish: "Veg thali", reason: "taste", at: at(-1300) }] };
// What the drawings painted as plain boxes is a real button or field here; the words in a field are not measured (the picture shows them).
const PAINTED = /button extra: “(Open|Busy|Closed|Digit \d|Back|See below|1 new order|Photo of today|Cash from|What customers|Signed in|Send feedback|Terms|Privacy)/, TYPED = /words missing: “\d” at \d+,(738|718|463) 14×31/;
const CUE = /edge: 0,(813|538|603) (412|360)×37/;   // the hairline of See below is the one of every app (CR-0024)
const DOOR = /box missing: 0,(0|107) (412|360)×(108|74)|box extra: 0,0 (412|360)×181|words missing: “By continuing|words extra: “(By continuing you agree to our|Terms|and|Privacy)”/;   // one coloured top instead of the drawing's two pieces; the two links are links
const GOOGLE = /box extra: \d+,\d+ 32×32 ground 255,255,255|photo moved: \d+,\d+ 20×20|words moved: “Continue with Google” by 6,0/;   // Google asks for its own white ground under the mark on a coloured button
const UNDER = /words missing: “(Khichdi|This phone|Khichdi · Better packing · yesterday)” at (76,796|20,799|76,588)|words moved: “10 of 10” by 12/;   // under the strip See below; and the sample shows five of its ten dishes
const BADGE = /words (extra|missing): “\d” at (95|87),(855|580) 7×16|box (extra|missing): (89|80),(853|578) 20×20/;   // the number of orders to answer is the true one; the drawing kept the number of another moment
const TOP = /box extra: 0,101 (412|360)×/;
const photo = readFileSync(resolve("/home/claude/gs-fix/app/tests/e2e/locked", "../../../public/food/tray.webp"));
async function open(context: BrowserContext, page: Page, name: string, orders: object[], change?: (n: Net) => void) {
  await page.clock.install({ time: NINE });
  const net = await setup(context, page, orders as never);
  Object.assign(net.state, { kitchen: "k-1", clockAt: NINE.getTime(), pickupOn: true, kitchenSaid: SAID, anonymous: false, userEmail: "kitchen@example.com",
    riders: [{ user_id: "r-1", name: "Rahul", phone: "9000000001", online: true, lat: 28.5781, lng: 77.21, updated_at: NINE.toISOString() }],
    menu: DISHES.map((n, i) => ({ id: `d${i}`, name: n, price_paise: 11000, image_url: `https://img.test/${i}.webp`, image_credit: null, veg: true, category: null, available: n !== "Rajma chawal", ran_out_at: n === "Rajma chawal" ? at(-60) : null, description: null, kitchen_id: "k-1" })) });
  Object.assign(net.state.kitchens[0], { name: "Hauz Khas Kitchen", opens_at: "08:00:00", closes_at: "23:00:00", lat: 28.57, lng: 77.21 });
  for (const u of ["https://img.test/**", "https://test.supabase.co/storage/v1/object/public/**"]) await context.route(u, (r) => r.fulfill({ status: 200, contentType: "image/webp", body: photo }));
  await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => (window as unknown as { __p?: string }).__p ?? "granted" }); });
  change?.(net);
  await phoneOf(context, page, name); await page.goto("/kitchen/");
  return net;
}
const KNOWN = [TOP, UNDER, PAINTED, CUE, BADGE];
const still = async (page: Page) => { await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(600); };
const tab = async (page: Page, n: string) => { await page.locator(".ui-tabs").getByRole("button", { name: n }).click(); };
const onSheet = async (page: Page, name: string, o: Options = {}) => { await page.waitForTimeout(600); const below = Math.round((await page.locator(".ui-sheet").boundingBox())!.y) - 6; await locked(page, name, { below, known: [PAINTED, TYPED], ...o }); };
const V = ["d", "n", "s"];

for (const v of V) test(`kd-034-${v}: the way in`, async ({ context, page }) => { await open(context, page, `kd-034-${v}`, [], (n) => { n.state.kitchen = null as never; n.state.anonymous = true; }); await expect(page.getByRole("button", { name: /Google/ })).toBeVisible(); await still(page); await locked(page, `kd-034-${v}`, { known: [DOOR, GOOGLE, PAINTED] }); });
for (const v of V) test(`kd-034b-${v}: this account is not on the list`, async ({ context, page }) => { await open(context, page, `kd-034b-${v}`, [], (n) => { n.state.kitchen = null as never; }); await expect(page.getByText("Not kitchen staff yet")).toBeVisible(); await still(page); await locked(page, `kd-034b-${v}`, { known: [DOOR] }); });
for (const v of V) test(`kd-035-${v}: two orders to answer`, async ({ context, page }) => { await open(context, page, `kd-035-${v}`, [NEW1, NEW2]); await expect(page.getByText("Chhole chawal")).toBeVisible(); await still(page); await locked(page, `kd-035-${v}`, { known: KNOWN }); });
for (const v of V) test(`kd-035b-${v}: no new orders`, async ({ context, page }) => { await open(context, page, `kd-035b-${v}`, DONE); await expect(page.getByText("No new orders")).toBeVisible(); await still(page); await locked(page, `kd-035b-${v}`, { known: KNOWN }); });
for (const v of V) test(`kd-035c-${v}: this phone will not ring`, async ({ context, page }) => {
  await context.addInitScript(() => { (window as unknown as { __p: string }).__p = "default"; });
  await open(context, page, `kd-035c-${v}`, [NEW1, NEW2]); await expect(page.getByText("This phone will not ring")).toBeVisible(); await still(page); await locked(page, `kd-035c-${v}`, { known: KNOWN });
});
for (const v of V) test(`kd-035d-${v}: no internet`, async ({ context, page }) => { await open(context, page, `kd-035d-${v}`, [NEW1]); await expect(page.getByText("Less spicy")).toBeVisible(); await still(page); await context.setOffline(true); await expect(page.getByRole("status").getByText("No internet")).toBeVisible(); await still(page); await locked(page, `kd-035d-${v}`, { known: KNOWN }); });
for (const v of V) test(`kd-037-${v}: why not`, async ({ context, page }) => {
  await open(context, page, `kd-037-${v}`, [NEW1]); await page.getByRole("button", { name: "Decline 7c41" }).click(); await page.getByRole("button", { name: "A dish is sold out" }).click(); await page.getByRole("button", { name: "Rajma chawal" }).click();
  await expect(page.getByText("The customer reads")).toBeVisible(); await onSheet(page, `kd-037-${v}`);
});
for (const v of V) test(`kd-038-${v}: on the stove`, async ({ context, page }) => { await open(context, page, `kd-038-${v}`, [COOK1, COOK2, READY]); await tab(page, "Cooking"); await expect(page.getByText("Rahul is 3 min away")).toBeAttached(); await still(page); await locked(page, `kd-038-${v}`, { known: KNOWN }); });
for (const v of V) test(`kd-038b-${v}: nothing on the stove`, async ({ context, page }) => { await open(context, page, `kd-038b-${v}`, []); await tab(page, "Cooking"); await still(page); await locked(page, `kd-038b-${v}`, { known: KNOWN }); });
for (const v of V) test(`kd-038c-${v}: a new order meanwhile, one late, one not saved`, async ({ context, page }) => {
  const net = await open(context, page, `kd-038c-${v}`, [{ ...COOK1, ready_by: at(-3.2) }, COOK2, READY, NEW2]); await tab(page, "Cooking"); net.state.reply = { status: 500, body: {} };
  await page.getByRole("button", { name: "Start 7c3f" }).click(); await expect(page.getByText("Could not save. Tap Start again.")).toBeVisible(); await page.locator(".ks").evaluate((e) => e.scrollTo(0, 0)); await still(page); await locked(page, `kd-038c-${v}`, { known: [...KNOWN, /No\. 7c3d|“1” at 36,781|Veg thali|See below|box (extra|missing): (20,743|0,814|0,538)|icon (extra|missing): (20,733|161,824|134,548)|“2” at 36,532|“Rajma chawal” at 76,534/] });
});
for (const v of V) test(`kd-038d-${v}: cancelled while it cooked, and the rider is here`, async ({ context, page }) => {
  const gone = O("7c3b5a10", "preparing", 9, [it("Poha", 1)], { accepted_at: at(-8), ready_by: at(3) });
  const net = await open(context, page, `kd-038d-${v}`, [gone, READY], (n) => { (n.state as unknown as { riders: { lat: number }[] }).riders[0].lat = 28.5702; }); await tab(page, "Cooking"); await expect(page.getByText("Poha")).toBeVisible();
  net.state.orders = [{ ...gone, status: "cancelled", cancelled_by: "customer", updated_at: at(0.1) }, READY] as never; await page.clock.runFor(31_000); await expect(page.getByText("The customer cancelled. Stop cooking.")).toBeVisible(); await still(page); await locked(page, `kd-038d-${v}`, { known: KNOWN });
});
const code = async (context: BrowserContext, page: Page, name: string, answer: object | null) => {
  const net = await open(context, page, name, [READY]);
  await context.route("**/rest/v1/rpc/kitchen_handover_v1*", (r) => (answer ? r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, contentType: "application/json", body: JSON.stringify(answer) }) : r.abort()));
  await tab(page, "Cooking"); await page.getByRole("button", { name: "Enter his code 7c3d" }).click(); await expect(page.getByRole("heading", { name: "Rahul's code" })).toBeVisible(); return net;
};
for (const v of V) test(`kd-040-${v}: his code`, async ({ context, page }) => { await code(context, page, `kd-040-${v}`, { ok: true }); await page.keyboard.type("47"); await onSheet(page, `kd-040-${v}`); });
for (const v of V) test(`kd-040b-${v}: not the code`, async ({ context, page }) => { await code(context, page, `kd-040b-${v}`, { ok: false, error: "wrong_code" }); await page.keyboard.type("475293"); await expect(page.getByRole("alert")).toBeVisible(); await onSheet(page, `kd-040b-${v}`); });
for (const v of V) test(`kd-040c-${v}: given to him`, async ({ context, page }) => { await code(context, page, `kd-040c-${v}`, { ok: true }); await page.keyboard.type("475293"); await expect(page.getByText("Given to Rahul")).toBeVisible(); await onSheet(page, `kd-040c-${v}`); });
for (const v of ["d", "n"]) test(`mm-040c-${v}: the code could not be checked`, async ({ context, page }) => { await code(context, page, `mm-040c-${v}`, null); await page.keyboard.type("475293"); await expect(page.getByRole("alert")).toBeVisible(); await still(page); await onSheet(page, `mm-040c-${v}`); });
for (const v of V) test(`kd-041-${v}: Today`, async ({ context, page }) => { await open(context, page, `kd-041-${v}`, DONE); await tab(page, "Today"); await expect(page.getByText("Cash from Rahul")).toBeVisible(); await expect(page.getByText("Veg thali")).toBeAttached(); await still(page); await locked(page, `kd-041-${v}`, { known: KNOWN }); });
for (const v of V) test(`kd-041b-${v}: Today, busy`, async ({ context, page }) => {
  await open(context, page, `kd-041b-${v}`, DONE.map((o) => ({ ...o, cash_handed_at: at(-5) })), (n) => { Object.assign(n.state.kitchens[0], { busy_until: at(60) }); Object.assign(n.state, { dayPhoto: { object: "0a1b2c3d-0000-4000-8000-0123456789aa/0a1b2c3d-0000-4000-8000-0123456789ab.jpg", state: "waiting" }, menu: n.state.menu.slice(5) }); });
  await tab(page, "Today"); await expect(page.getByText("The kitchen is busy")).toBeVisible(); await expect(page.getByText("Aloo paratha")).toBeAttached(); await still(page); await locked(page, `kd-041b-${v}`, { known: KNOWN, alias: { "10 of 10": "5 of 5" } });
});
for (const v of V) test(`kd-042-${v}: the rider's cash`, async ({ context, page }) => { await open(context, page, `kd-042-${v}`, DONE); await tab(page, "Today"); await page.getByRole("button", { name: /Cash from Rahul/ }).click(); await onSheet(page, `kd-042-${v}`); });
for (const v of ["d", "n"]) test(`mm-041e-${v}: the kitchen could not be loaded`, async ({ context, page }) => { await open(context, page, `mm-041e-${v}`, [], (n) => { n.state.kitchensDown = true; }); await tab(page, "Today"); await expect(page.getByText("Could not load")).toBeVisible(); await still(page); await locked(page, `mm-041e-${v}`, { known: KNOWN, alias: { "Hauz Khas Kitchen": "Your kitchen" } }); });
for (const v of V) test(`ai-k-said-${v}: what customers said`, async ({ context, page }) => { await open(context, page, `ai-k-said-${v}`, DONE); await tab(page, "Today"); await page.getByRole("button", { name: /What customers said/ }).click(); await expect(page.getByText("They loved")).toBeAttached(); await still(page); await locked(page, `ai-k-said-${v}`, { known: KNOWN, alias: { "Khichdi · Better packing · Monday": "Khichdi · Better packing · yesterday", "Veg thali · Taste · Monday": "Veg thali · Taste · yesterday" } }); });

// ph-k-veg is a picture of kd-035 with the marks laid over it: only the marks can be measured, the rest is held above.
for (const v of ["d", "n"]) test(`ph-k-veg-${v}: the green or brown mark before each dish`, async ({ context, page }) => {
  await open(context, page, `ph-k-veg-${v}`, [NEW1, NEW2], (n) => { n.state.oldDishes = ["Veg thali", "Rajma chawal"].map((id) => ({ id, veg: true })).concat([{ id: "Chhole chawal", veg: false }]); }); await expect(page.getByRole("img", { name: "Veg", exact: true })).toHaveCount(2); await expect(page.getByRole("img", { name: "Non-veg" })).toHaveCount(1); await still(page);
  const boxes = await page.locator(".ks-dish .ui-mark").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width]; })), want = ref(`ph-k-veg-${v}`)!.boxes.filter((b) => b.bd).map((b) => b.b);
  expect(want).toHaveLength(3); boxes.forEach((b, i) => { expect(Math.abs(b[0] - want[i][0]), "x").toBeLessThanOrEqual(4); expect(Math.abs(b[1] - want[i][1]), "y").toBeLessThanOrEqual(4); expect(Math.abs(b[2] - 18), "size").toBeLessThanOrEqual(2); });
});
for (const v of ["d", "n"]) test(`ph-k-set-${v}: Set up this phone`, async ({ context, page }) => { await inOurApp(context, { alerts: 1, lock: 1, battery: 0, start: 0, silent: 1 }); await open(context, page, `ph-k-set-${v}`, []); await expect(page.getByRole("dialog", { name: "Set up this phone" })).toBeVisible(); await still(page); await locked(page, `ph-k-set-${v}`, { known: [TOP, PAINTED, PHONE] }); });

// Stage 9: the day ahead and the count of leftovers (CR-0139, CR-0140).
const PLATES: [string, number][] = [["d0", 14], ["d1", 11], ["d2", 8]];
const AI = (o: object = {}) => {   // four Tuesdays, each the same: 40 orders, most of them from 8 to 9 pm
  const weeks = ["2026-09-29", "2026-10-06", "2026-10-13", "2026-10-20"], at11 = (n: number, h = "11") => Object.fromEntries(weeks.map((w) => [`${w}T${h}`, n]));
  return { day: "2026-10-27", orders: Object.fromEntries(weeks.flatMap((w) => [[`${w}T11`, 8], [`${w}T13`, 9], [`${w}T19`, 9], [`${w}T20`, 14]])), special: [], pots: null, sold: {}, kept: {}, counts: [],
    dishes: { ...Object.fromEntries(PLATES.map(([id, n]) => [id, at11(n)])), d3: at11(5, "13"), d4: at11(3, "13"), d8: at11(3, "13"), d5: at11(6), d6: at11(4), d7: at11(4), d9: at11(6) },
    cards: [["d0", 20], ["d1", 50], ["d2", 35], ["d3", 110], ["d4", 95], ["d8", 110]].map(([id, min]) => ({ dishId: id, dishName: String(id), mode: "batch", portionsPerBatch: 20, smallestBatch: 4, cookMin: min, holdMin: 60 })), ...o };
};
const SOLD = { d0: 12, d1: 11, d2: 8, d3: 5, d4: 2 }, EVENING = new Date(2026, 9, 27, 23, 30).getTime(), day = (h: number, m = 0) => new Date(2026, 9, 27, h, m).getTime();
const PHOTO = { object: "0a1b2c3d-0000-4000-8000-0123456789aa/0a1b2c3d-0000-4000-8000-0123456789ab.jpg", state: "used" };
async function atHour(context: BrowserContext, page: Page, name: string, ms: number, ai: object, orders: object[], change?: (n: Net) => void) {
  const net = await open(context, page, name, orders, (n) => { n.state.answers.kitchen_ai_v1 = ai; n.state.clockAt = ms; change?.(n); });
  await page.clock.setSystemTime(ms); await page.reload(); await tab(page, "Today"); await expect(page.getByText("Veg thali")).toBeAttached(); return net;
}
const STATE = /“Open”|box missing: (340|288),73 10×10/;   // the later drawing kd-041 has no second Open at the top of Today: the three answers under it say it already
const COVERED = /words missing: “(Kadhi chawal|Rajma chawal)” at 76,(796|526)/;   // under the strip See below
const NOWHERE = /edge: 0,514 360×37|“See below”|words missing: “(Kept for|tomorrow|Thrown away)” at \d+,5\d\d|box extra: 0,515 360×36|icon extra: 135,525|button extra: “(Count what|\d plates left|Close|Save|Done|Less|More|Staff eat it|Given away|Kept for tomorrow|Thrown away|.*, correct it)/;
for (const v of V) test(`ai-k-morning-${v}: before opening`, async ({ context, page }) => { await atHour(context, page, `ai-k-morning-${v}`, day(7), AI(), [], (n) => { n.state.menu = n.state.menu.map((d) => ({ ...d, available: true, ran_out_at: null })); n.state.kitchenSaid = null as never; }); await expect(page.getByText("About 40 orders today")).toBeVisible(); await still(page); await locked(page, `ai-k-morning-${v}`, { known: [...KNOWN, COVERED] }); });
for (const v of V) test(`ai-k-day-${v}: the next pot stands first`, async ({ context, page }) => { await atHour(context, page, `ai-k-day-${v}`, day(19, 20), AI({ dishes: { d2: Object.fromEntries(["2026-09-29", "2026-10-06", "2026-10-13", "2026-10-20"].map((w) => [`${w}T20`, 4])) }, cards: [{ dishId: "d2", dishName: "Chhole chawal", mode: "batch", portionsPerBatch: 5, smallestBatch: 5, cookMin: 30, holdMin: 60 }] }), DONE, (n) => { n.state.dayPhoto = PHOTO; }); await expect(page.getByText("Start Chhole chawal now")).toBeVisible(); await still(page); await locked(page, `ai-k-day-${v}`, { known: [...KNOWN, STATE, COVERED], alias: { "24 orders done": "12 orders done" } }); });
const shut = (n: Net) => { n.state.dayPhoto = PHOTO; Object.assign(n.state.kitchens[0], { open: false }); }, NO_CASH = DONE.map((o) => ({ ...o, cash_handed_at: at(-5) }));
for (const v of V) test(`ai-k-close-${v}: count what is left`, async ({ context, page }) => { await atHour(context, page, `ai-k-close-${v}`, EVENING, AI({ sold: SOLD }), NO_CASH, shut); await expect(page.getByText("Count what is left")).toBeVisible(); await still(page); await locked(page, `ai-k-close-${v}`, { known: [...KNOWN, NOWHERE], alias: { "41 orders done": "12 orders done" } }); });
for (const v of V) test(`ai-k-counted-${v}: counted`, async ({ context, page }) => { const c = (dish: string, left: number) => ({ dish, cooked: 9, left, went: left ? "staff_meal" : null, at: new Date(day(23, 20)).toISOString() }); await atHour(context, page, `ai-k-counted-${v}`, EVENING, AI({ sold: SOLD, counts: [c("d0", 2), c("d1", 0), c("d4", 1)] }), NO_CASH, shut); await expect(page.getByText("3 plates left")).toBeVisible(); await still(page); await locked(page, `ai-k-counted-${v}`, { known: [...KNOWN, NOWHERE], alias: { "41 orders done": "12 orders done" } }); });
for (const v of V) test(`ai-k-count-${v}: What is left?`, async ({ context, page }) => { await atHour(context, page, `ai-k-count-${v}`, EVENING, AI({ sold: SOLD }), NO_CASH, shut); await page.getByText("Count what is left").click(); const more = (n: string) => page.getByRole("button", { name: `More, left of ${n}` }).click(); await more("Veg thali"); await more("Veg thali"); await more("Khichdi"); await page.getByRole("button", { name: "Staff eat it" }).click(); await page.locator(".ks-left .ui-scroll").evaluate((e) => { e.scrollTop = 0; }); await still(page); await locked(page, `ai-k-count-${v}`, { known: [...KNOWN, NOWHERE, ...(v === "s" ? [/box missing: 0,514 360×37|icon missing: 134,524/] : [])] }); });   // on the small phone he had to scroll to count, and the strip See below goes with the first scroll
for (const v of V) test(`ai-k-dish-${v}: one dish, corrected`, async ({ context, page }) => { await atHour(context, page, `ai-k-dish-${v}`, EVENING, AI({ sold: SOLD }), NO_CASH, shut); await page.getByText("Count what is left").click(); const more = page.getByRole("button", { name: "More, left of Veg thali" }); await more.click(); await more.click(); await page.getByRole("button", { name: "Veg thali, correct it" }).click(); await page.getByRole("dialog", { name: "Veg thali" }).getByRole("button", { name: "Given away" }).click(); await still(page); await onSheet(page, `ai-k-dish-${v}`, { known: [PAINTED, TYPED, NOWHERE] }); });

// The three that sleep in the kitchen (CR-0147), woken here.
const BAG_AT = O("7c41e9a2", "preparing", 11, []);
for (const v of V) test(`ai-k-bag-${v}: the photo of the packed food`, async ({ context, page }) => {
  await open(context, page, `ai-k-bag-${v}`, [{ ...BAG_AT, items: [it("Veg thali", 1), it("Rajma chawal", 2)] }], (n) => { n.state.answers.kitchen_pack_on_v1 = true; });
  await tab(page, "Cooking"); await page.getByRole("button", { name: /^Ready / }).click(); await expect(page.getByRole("dialog", { name: "Photo of the packed food" })).toBeVisible(); await onSheet(page, `ai-k-bag-${v}`, { known: [PAINTED, /photo|“No\. 7c/] });
});
const STORE = (() => { const buys = (item: string, amount: number, unit: string, vendor: string) => Array.from({ length: 7 }, (_, i) => ({ kitchenId: "k", vendor, item, amount, unit, paidPaise: 5000, boughtAt: new Date(2026, 9, 26 - i, 9).toISOString() })), A = "Sharma Kirana", B = "Green Park Sabzi", L: [string, number, string, number, string][] = [["Rice", 2.5, "kg", 1, A], ["Rajma", 0.8, "kg", 1, A], ["Ghee", 0.4, "l", 1, A], ["Onion", 1.6, "kg", 1, B], ["Tomato", 1.2, "kg", 1, B], ["Curd", 1, "kg", 0.5, B]];
  const orders = Object.fromEntries(["2026-09-30", "2026-10-07", "2026-10-14", "2026-10-21"].flatMap((d) => [[`${d}T13`, 18], [`${d}T20`, 20]]));
  return { now: new Date(2026, 9, 27, 21).toISOString(), day: "2026-10-28", orders, dishes: {}, special: [], recipes: [], sold: [], items: L.map(([item, , unit, pack, vendor]) => ({ item, unit, pack, vendor })), counts: L.map(([item, , unit]) => ({ kitchenId: "k", item, amount: 0, unit, countedAt: new Date(2026, 9, 27, 20).toISOString() })), buys: L.flatMap(([item, n, unit, , vendor]) => buys(item, n, unit, vendor)) }; })();
for (const v of V) test(`ai-k-buy-${v}: tomorrow's shopping`, async ({ context, page }) => { await atHour(context, page, `ai-k-buy-${v}`, day(21), null as never, [], (n) => { n.state.answers.kitchen_buy_v1 = STORE; }); await page.getByText("Tomorrow's shopping").click(); await expect(page.getByText("For about 38 orders")).toBeVisible(); await still(page); await locked(page, `ai-k-buy-${v}`, { known: [...KNOWN, /button extra: “(Share|Rice|Rajma|Ghee|Onion|Tomato|Curd|What you buy)|edge: 0,514 360×37|(words|box|icon) extra: .*(76|385|20|30),7[2-5]\d /], alias: { "Tuesday, 28 Oct": "Wednesday, 28 Oct" } }); });
// CR-0147, part 7: an order for later says for when, and when to start.
for (const v of V) test(`ai-k-later-${v}: an order for later`, async ({ context, page }) => {
  const L = { ...O("7c45aaaa", "placed", 0, [it("Rajma chawal", 1)]) };
  await open(context, page, `ai-k-later-${v}`, [NEW2, L], (n) => { n.state.answers.kitchen_later_v1 = [{ id: L.id, for: new Date(2026, 9, 27, 14).toISOString(), start: new Date(2026, 9, 27, 13, 30).toISOString() }]; });
  await expect(page.getByText("For 2:00 pm")).toBeVisible(); await locked(page, `ai-k-later-${v}`, { known: KNOWN });
});
// CR-0191 (25 Dec): what the kitchen types in for the list. The drawings painted the buttons and the fields; here they are real; the joined bar has the line and the Night colour of every joined bar in the app (CR-0083), and a white sheet over a blurred page is one ground.
const SHOP = /edge: (206|180),(838|563) \d+×56|colour: “(Add one|Close|Not yet|Remove)” 255,222,89|icon colour: \d+,856|box missing: 0,\d+ (412|360)×\d+ ground 255,255,255|button extra: “(₹|1”|Sharma|Green Park|Back|Add|Count the store|Close|Save|Remove|Not yet|Bought|Share|kg|g|l|ml|pc|Rice|Rajma|Ghee|Onion|Tomato|Curd|What you buy)/, IN = /words extra: “kg” at 49|words missing: “(\d[\d.]*( kg)?|₹390|Rice|Onion|Green Park Sabzi|Sharma Kirana|A new shop)”/;
const STRIP = /“See below”|(box|icon) extra: (0|135),5(15|25)|(words|button) missing: .* at \d+,(496|501|506|518)|missing: (.* )?20,547 /;   // on the short phone the strip See below stands over the last row, as on every page (CR-0024)
const SMALL_STORE = { ...STORE, shops: ["Sharma Kirana", "Green Park Sabzi"], items: STORE.items.map((i) => (i.item === "Curd" ? { ...i, unit: "g", pack: 500 } : i)) };
const shopping = async (context: BrowserContext, page: Page, name: string, a: object) => { await atHour(context, page, name, day(21), null as never, [], (n) => { n.state.answers.kitchen_buy_v1 = a; }); await page.getByText("Tomorrow's shopping").click(); };
const things = async (context: BrowserContext, page: Page, name: string) => { await shopping(context, page, name, SMALL_STORE); await page.getByRole("button", { name: /^What you buy/ }).click(); await expect(page.getByText("6 things from 2 shops")).toBeVisible(); };
for (const v of V) {
  test(`ai-k-shop-none-${v}: nothing written down yet`, async ({ context, page }) => { await shopping(context, page, `ai-k-shop-none-${v}`, { ...STORE, items: [], counts: [], buys: [], shops: [] }); await still(page); await locked(page, `ai-k-shop-none-${v}`, { known: [...KNOWN, SHOP] }); });
  test(`ai-k-shop-items-${v}: what you buy`, async ({ context, page }) => { await things(context, page, `ai-k-shop-items-${v}`); await still(page); await locked(page, `ai-k-shop-items-${v}`, { known: [...KNOWN, SHOP, ...(v === "s" ? [STRIP] : [])] }); });
  test(`ai-k-shop-add-${v}: add one`, async ({ context, page }) => { await things(context, page, `ai-k-shop-add-${v}`); await page.getByRole("button", { name: "Add one" }).click(); await page.getByLabel("What is it?").fill("Rice"); await page.getByLabel("Shop", { exact: true }).selectOption("Sharma Kirana"); await still(page); await locked(page, `ai-k-shop-add-${v}`, { known: [...KNOWN, SHOP, IN], blur: true }); });
  test(`ai-k-shop-count-${v}: count the store`, async ({ context, page }) => { await things(context, page, `ai-k-shop-count-${v}`); await page.getByRole("button", { name: "Count the store", exact: true }).click(); await page.getByLabel("Rice, in kg").fill("2"); await still(page); await locked(page, `ai-k-shop-count-${v}`, { known: [...KNOWN, SHOP, IN, ...(v === "s" ? [STRIP] : [])], blur: true }); });
  test(`ai-k-shop-bought-${v}: did you buy it`, async ({ context, page }) => { await shopping(context, page, `ai-k-shop-bought-${v}`, SMALL_STORE); await page.getByRole("button", { name: /^Rice/ }).last().click(); await page.getByLabel("Paid").fill("390"); await still(page); await locked(page, `ai-k-shop-bought-${v}`, { known: [...KNOWN, SHOP, IN], blur: true }); });
  test(`ai-k-shop-list-${v}: the list, with one thing bought`, async ({ context, page }) => {
    const has = (item: string) => ({ kitchenId: "k", item, amount: 50, unit: item === "Ghee" ? "l" : "kg", countedAt: new Date(2026, 9, 27, 20).toISOString() });
    await shopping(context, page, `ai-k-shop-list-${v}`, { ...SMALL_STORE, counts: [...STORE.counts.filter((c) => c.item !== "Tomato"), has("Tomato")], buys: [...STORE.buys, { kitchenId: "k", vendor: "Sharma Kirana", item: "Rice", amount: 6, unit: "kg", paidPaise: 39000, boughtAt: new Date(2026, 9, 27, 20, 30).toISOString() }] });
    await expect(page.getByText("Bought, ₹390")).toBeVisible(); if (v === "s") await page.locator(".ks-left .ks").evaluate((e) => { e.scrollTop = 9999; });
    await still(page); await locked(page, `ai-k-shop-list-${v}`, { known: [...KNOWN, SHOP], alias: { "Tuesday, 28 Oct": "Wednesday, 28 Oct" } });
  });
  test(`ai-k-shop-row-${v}: the row on Today`, async ({ context, page }) => { await atHour(context, page, `ai-k-shop-row-${v}`, day(21), null as never, [], (n) => { n.state.answers.kitchen_buy_v1 = { ...STORE, items: [], counts: [], buys: [], shops: [] }; }); await expect(page.getByText("Write down what you buy, once")).toBeVisible(); await still(page); await locked(page, `ai-k-shop-row-${v}`, { known: [...KNOWN], above: v === "s" ? 330 : 370 }); });
}
test("ai-k-shop-new-d: a new shop", async ({ context, page }) => { await things(context, page, "ai-k-shop-new-d"); await page.getByRole("button", { name: "Add one" }).click(); await page.getByLabel("What is it?").fill("Onion"); await page.getByLabel("Shop", { exact: true }).selectOption({ label: "A new shop" }); await page.getByLabel("Its name").fill("Green Park Sabzi"); await still(page); await locked(page, "ai-k-shop-new-d", { known: [...KNOWN, SHOP, IN, /words (missing|extra): “\d things from/], blur: true }); });
test("ai-k-shop-edit-d: change or remove", async ({ context, page }) => { await things(context, page, "ai-k-shop-edit-d"); await page.getByRole("button", { name: /^Rice/ }).last().click(); await still(page); await locked(page, "ai-k-shop-edit-d", { known: [...KNOWN, SHOP, IN], blur: true }); });
for (const v of V) test(`ai-k-voice-${v}: asked by voice`, async ({ context, page }) => {
  await inOurApp(context, { alerts: 1, lock: 1, battery: 1, start: 1, silent: 1, hear: 1 } as never, { hear: "Agla batch?" });
  await atHour(context, page, `ai-k-voice-${v}`, day(19, 5), AI({ dishes: { d2: Object.fromEntries(["2026-09-29", "2026-10-06", "2026-10-13", "2026-10-20"].map((w) => [`${w}T20`, 4])) }, cards: [{ dishId: "d2", dishName: "Chhole chawal", mode: "batch", portionsPerBatch: 5, smallestBatch: 5, cookMin: 20, holdMin: 60 }] }), []);
  await page.getByText("Ask by voice").click(); await expect(page.getByText("GoServe says")).toBeVisible(); await onSheet(page, `ai-k-voice-${v}`);
});


// ---- #2072, CR-0195 "Another dish was left": the owner picked A's button and B's list (1 Jan 2027) ----
const OUT = "/home/claude/work/still/left", REST = ["Aloo paratha", "Methi paratha", "Besan cheela", "Uttapam", "Litti chokha", "Poha", "Luchi aloo"];
type What = { open?: boolean; picked?: string; empty?: boolean; all?: boolean; two?: boolean };
async function count(context: BrowserContext, page: Page, name: string, two = false) {
  await atHour(context, page, name, EVENING, AI({ sold: SOLD }), NO_CASH, shut); await expect(page.getByText("Count what is left")).toBeVisible(); await still(page); await page.getByText("Count what is left").click();
  await expect(page.getByRole("dialog", { name: "What is left?" })).toBeVisible(); await page.setViewportSize({ width: 390, height: 844 });
  if (two) { const more = page.getByRole("button", { name: "More, left of Veg thali" }); await more.click(); await more.click(); await page.locator(".ks-left .ui-scroll").evaluate((e) => { e.scrollTop = 0; }); }
  await still(page);
}
async function paint(page: Page, w: What, name: string) {
  await page.evaluate(({ w, REST }) => {
    const list = document.querySelector<HTMLElement>(".ks-left .ks-list")!, rows = [...list.querySelectorAll<HTMLElement>(".ks-potrow")], img = list.querySelector<HTMLImageElement>("img")?.src ?? "";
    const night = document.documentElement.dataset.theme === "night", green = night ? "#FFDE59" : "#45654E", ink = night ? "#E8ECF5" : "#263528", line = night ? "#7C89A6" : "#45654E", soft = night ? "#2B3A5C" : "#DDE3DA", ground = getComputedStyle(document.querySelector(".ks-left")!).backgroundColor;
    const add = (n: string) => { const r = rows[rows.length - 1].cloneNode(true) as HTMLElement; const walk = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); const t: Text[] = []; while (walk.nextNode()) t.push(walk.currentNode as Text);
      for (const x of t) { if (x.data.trim() === "Khichdi") x.data = n; else if (/sold$/.test(x.data.trim())) x.data = "Not sold today"; } r.querySelector("output")!.textContent = "0"; list.append(r); };
    let rest = REST.slice();
    if (w.empty) rows.forEach((r) => r.remove());
    if (w.picked) { add(w.picked); rest = rest.filter((n) => n !== w.picked); }
    if (w.all) { rest.forEach(add); rest = []; }
    if (rest.length) {
      const b = document.createElement("button"); b.type = "button";
      b.style.cssText = `display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:52px;margin-top:${w.empty ? 0 : 12}px;border:1px solid ${line};border-radius:6px;background:transparent;color:${green};font-family:inherit;font-size:16px;font-weight:700;line-height:1`;
      b.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${green}" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>Another dish was left</span>`; list.after(b);
    }
    if (!w.open) return;
    const back = document.createElement("div"); back.style.cssText = "position:fixed;inset:0;z-index:90;background:rgb(0 0 0 / 0.45);display:flex;align-items:flex-end";
    const sheet = document.createElement("section"); sheet.style.cssText = `width:100%;max-height:80%;overflow:hidden;box-sizing:border-box;padding:18px 20px 20px;border-radius:14px 14px 0 0;background:${ground};color:${ink}`;
    sheet.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"><h2 style="margin:0;font-family:var(--gs-font-display);font-weight:800;font-size:22px;line-height:26px">Which dish?</h2><span style="font-size:15px;font-weight:700;color:${green};text-decoration:underline">Close</span></div><p style="margin:0 0 12px;font-size:14px;line-height:19px;opacity:.8">On the menu, not in the list yet. Tap one.</p>`
      + `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">${rest.map((n) => `<div style="border:1px solid ${soft};border-radius:6px;overflow:hidden"><img src="${img}" alt="" style="display:block;width:100%;height:84px;object-fit:cover"><b style="display:block;padding:8px 8px 10px;font-size:14px;font-weight:600;line-height:1.2">${n}</b></div>`).join("")}</div>`;
    back.append(sheet); document.body.append(back);
  }, { w, REST });
  await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${name}.png` });
}
const ALL: [string, What][] = [["lf-1-button-d", { two: true }], ["lf-2-list-d", { two: true, open: true }], ["lf-3-picked-d", { two: true, picked: "Poha" }], ["lf-4-none-d", { empty: true }], ["lf-5-all-d", { all: true }], ["lf-1-button-n", { two: true }], ["lf-2-list-n", { two: true, open: true }]];
for (const [n, w] of ALL) test(n, async ({ context, page }) => { await count(context, page, n, !!w.two); await paint(page, w, n); });
