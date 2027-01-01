// Stage 7 of the locked design: the whole admin app (CR-0124 to 0137, 0143, 0145, 0146, 0150, 0153, 0171, 0177). The pictures of the AI cards (ai-a-*) that wait for stage 9 are not here.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ago, B, clockAt, DAY, id, IT, KITCHENS, LATE, MEERA, NUMBERS, on, ONE, OWNER, PEOPLE, PHOTO, R, RAHUL, SAID, STARS, WORK, admin, type Net } from "../adminCity";
import { ownLines } from "./only";
import { locked, type Options } from "./locked";
import { phoneOf } from "./moment";

// What the drawings painted as plain boxes is a real button, link or field here.
const PAINTED = /button extra: “/, TOP = /box extra: 0,101 (412|360)×/, CUE = /edge: 0,\d+ (412|360)×37/;
const DOOR = /box missing: 0,(0|107) (412|360)×(108|74)|box extra: 0,0 (412|360)×181|words missing: “By continuing|words extra: “(By continuing you agree to our|Terms|and|Privacy)”/, GOOGLE = /box extra: \d+,\d+ 32×32 ground 255,255,255|photo moved: \d+,\d+ 20×20|words moved: “Continue with Google” by 6,0/;   // as in the kitchen's (kitchen.spec.ts)
const KNOWN = [PAINTED, TOP, CUE];
// See below shows from 48 px on (scrollEdges.ts); the menu has 45 left there, so its last dish stands in the strip's place.
// Lines that lie half under See below: the drawing's hairline cuts them a few pixels lower than the app's (CR-0024). Named one by one, so that nothing else can hide there.
const UNDER: Record<string, RegExp> = { "ai-a-numbers-d": /Of today's customers/, "ai-a-numbers-n": /Of today's customers/, "ai-a-numbers-s": /“9 of 10” at 269,517|Of the orders delivered/, "ai-a-yesterday-s": /“2” at 330,517/, "ai-a-missed-s": /A dish was sold out/, "ai-a-place-s": /See below|icon missing: 134,524|box missing: 0,514 /, "ai-a-menu-d": /See below|Poha|“›” at 385,807|photo extra: 20,799|icon missing: 160,799|box (missing|extra): (0,789|20,788) /, "ai-a-menu-n": /See below|Poha|“›” at 385,807|photo extra: 20,799|icon missing: 160,799|box (missing|extra): (0,789|20,788) /, "ai-a-city-d": /See below|sonu@|Send again|Kitchen staff · asked|(icon|box) extra: (161|0),7[34]4/, "ai-a-city-n": /See below|sonu@|Send again|Kitchen staff · asked|(icon|box) extra: (161|0),7[34]4/, "ai-a-cityok-d": /See below|(icon|box) extra: (161|0),7[34]4/, "ai-a-cityok-n": /See below|(icon|box) extra: (161|0),7[34]4/, "ai-a-hours-s": /98765 00001/, "ai-a-who-s": /“›” at 333,580/,
  "ai-a-orders-d": /See below|“›” at 385,790|₹380” at 76,807|7:45 am|(icon|box) extra: (161|0),8[12]4/, "ai-a-orders-n": /See below|“›” at 385,790|₹380” at 76,807|7:45 am|(icon|box) extra: (161|0),8[12]4/, "ai-a-left-d": /box missing: 20,108 372×2 /, "ai-a-left-n": /box missing: 20,108 372×2 /, "ad-054-d": /“›” at 385,790/, "ad-054-n": /“›” at 385,790/, "ad-054-s": /box extra: 20,536 44×39/, "ad-054q-s": /“7:25 am” at 274,519|“Hauz Khas Kitchen · ₹255” at 76,521/, "ad-055-s": /“Customer · 98765 43210” at 76,498/, "ad-068-s": /“Riders” at 76,502/, "ai-a-photo-s": /“Flat 4, 2nd floor, Green Park” at 36,494/, "ai-a-said-s": /“Near the park gate” at 36,494/, "so-074-s": /“Not yet” at 292,500/ };
const open = async (context: BrowserContext, page: Page, name: string, o: Parameters<typeof admin>[2] = {}) => { await phoneOf(context, page, name); return admin(context, page, o); };
// A word that the drawing paints inside a field is the field's own value here (or its hint): it is looked for there, and only then the picture may miss it.
const typed = async (page: Page): Promise<RegExp[]> => (await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".as-form input, .as-cook input, .as-form select, .as-sheet input, .as-num, .as-find input")].map((e) => {
  const v = e instanceof HTMLSelectElement ? e.selectedOptions[0]?.text ?? "" : e.value || e.placeholder, t = /^(\d\d):(\d\d)$/.exec(v);
  return t ? `${Number(t[1]) % 12 || 12}:${t[2]} ${Number(t[1]) < 12 ? "am" : "pm"}` : v;
}))).filter(Boolean).map((v) => new RegExp(`words missing: “${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}”`));
const still = async (page: Page) => { await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(600); };
const tab = (page: Page, n: string) => page.locator(".ui-tabs").getByRole("button", { name: n }).click();
const tap = (page: Page, n: string | RegExp) => page.getByRole("button", { name: n }).first().click();
const see = (page: Page, t: string | RegExp) => expect(page.getByText(t).first()).toBeVisible();
type More = Options & { waits?: boolean };   // waits: the drawing shows the field the cursor waits in
const check = async (page: Page, name: string, { waits, ...o }: More = {}) => { if (waits) await page.waitForTimeout(600); else await still(page); await locked(page, name, { ...o, known: [...KNOWN, ...(UNDER[name] ? [UNDER[name]] : []), ...(await typed(page)), ...(o.known ?? [])] }); };
const onSheet = async (page: Page, name: string, { waits, ...o }: More = {}) => { await page.waitForTimeout(600); if (!waits) await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); const below = Math.round((await page.locator(".ui-sheet").last().boundingBox())!.y) - 6; await locked(page, name, { below, ...o, known: [PAINTED, ...(await typed(page)), ...(o.known ?? [])] }); };
const V = ["d", "n", "s"], V2 = ["d", "n"];
const each = (name: string, vs: string[], f: (a: { context: BrowserContext; page: Page; n: string }) => Promise<unknown>) => { for (const v of vs) test(`${name}-${v}`, async ({ context, page }) => { await f({ context, page, n: `${name}-${v}` }); }); };

// The door
each("ad-053", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.admin = false; x.state.anonymous = true; x.state.userEmail = null; } }); await expect(page.getByRole("button", { name: /Google/ })).toBeVisible(); await check(page, n, { known: [DOOR, GOOGLE] }); });
each("ad-053b", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.admin = false; x.state.userEmail = "someone@example.com"; } }); await see(page, "Not an admin account"); await check(page, n, { known: [DOOR] }); });

// Orders
each("ad-054", V, async ({ context, page, n }) => { await open(context, page, n); await see(page, "Needs you"); await check(page, n); });
each("ad-054q", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_orders_v1 = { ...DAY, needs: [] }; } }); await see(page, "Nothing needs you"); await check(page, n); });
each("ad-054e", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_orders_v1 = { needs: [], orders: [], done: 0, kitchens_open: 2 }; } }); await see(page, "No orders yet"); await check(page, n); });
each("mm-054e", V2, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_orders_v1 = "down"; } }); await see(page, "Could not load"); await check(page, n, { alias: { "Monday, 27 Oct": "Tuesday, 27 Oct" }, known: [/words missing: “3”|box missing: 73,853 20×20/] }); });   // no badge while nothing is known
each("ad-055", V, async ({ context, page, n }) => { await open(context, page, n, { one: MEERA }); await tap(page, /^Meera/); await see(page, "What happened"); await check(page, n); });
each("ad-055c", V, async ({ context, page, n }) => { await open(context, page, n, { one: MEERA }); await tap(page, /^Meera/); await tap(page, "Cancel order"); await page.getByText("Kitchen cannot cook it").click(); await onSheet(page, n); });
each("ad-055a", V, async ({ context, page, n }) => { await open(context, page, n, { one: ONE("7c3f", "Asha Verma", "9876543210", "placed", ago(7), { items: [IT("Veg thali", 2, 125)], total_paise: 27000, bill: { items_paise: 25000, fees: { delivery_paise: 2000 } }, alarm: { kind: "not_accepted", mins: 7 } }) }); await tap(page, /^Not accepted/); await see(page, "Call kitchen"); await check(page, n); });
each("ad-055n", V, async ({ context, page, n }) => { await open(context, page, n, { one: ONE("7c3d", "Dev", "9876543212", "cancelled", ago(26), { kitchen: B, rider: RAHUL, cancelled_by: "rider", cancel_reason: "refused_at_door", refuse_code: "nobody", cancelled_at: ago(1) }) }); await tap(page, /^Dev/); await see(page, "Nobody at the door"); await check(page, n); });
each("mm-055c", V2, async ({ context, page, n }) => { await open(context, page, n, { one: { ...MEERA, id: id("7c3e"), status: "cancelled", cancelled_by: "admin", cancel_code: "cannot_cook", cancel_reason: "The kitchen could not cook it.", cancelled_at: clockAt(9, 12) } }); await tap(page, /^Meera/); await see(page, /You cancelled it/); await check(page, n, { alias: { "No. 7c41": "No. 7c3e" } }); });
each("ai-a-said", V, async ({ context, page, n }) => { await open(context, page, n, { one: SAID({ said: { food: { reasons: ["cold"], words: "The rice was cold.", photos: [], dishes: ["Rajma chawal"] }, rider: { reasons: ["on_time", "polite"], words: null, photos: [], dishes: [] } } }) }); await tap(page, /^2 stars/); await see(page, "The rider"); await check(page, n); });
const KAVYA = (o: object = {}) => SAID({ id: id("7c35"), at: clockAt(7, 10), name: "Kavya", phone: "9876543214", food: 1, said: { food: { reasons: ["missing"], words: "This is chhole, not rajma.", photos: ["a/b.jpg"], dishes: [] }, rider: { reasons: ["on_time", "polite"], words: null, photos: [], dishes: [] } }, ...o });
const hers = (x: Net) => { x.state.answers.admin_orders_v1 = { ...DAY, needs: [{ ...STARS, order: id("7c35"), name: "Kavya", stars: 1 }] }; };
each("ai-a-photo", V, async ({ context, page, n }) => { await open(context, page, n, { one: KAVYA(), change: hers }); await tap(page, /^1 star/); await expect(page.getByAltText("What came")).toBeVisible(); await check(page, n); });
each("ai-a-back1", V, async ({ context, page, n }) => { await open(context, page, n, { one: KAVYA(), change: hers }); await tap(page, /^1 star/); await tap(page, "Money back"); await page.getByLabel("UPI ID").fill("kavya@upi"); await onSheet(page, n, { waits: true }); });
each("ai-a-back2", V, async ({ context, page, n }) => { await open(context, page, n, { one: KAVYA(), change: hers }); await context.route("upi:**", (r) => r.abort()); await tap(page, /^1 star/); await tap(page, "Money back"); await page.getByLabel("UPI ID").fill("kavya@upi"); await page.getByRole("link", { name: "Open UPI app" }).evaluate((a: HTMLAnchorElement) => { a.addEventListener("click", (e) => e.preventDefault()); a.click(); }); await see(page, "Did you send ₹380?"); await onSheet(page, n); });
each("ai-a-back3", V, async ({ context, page, n }) => { await open(context, page, n, { one: KAVYA({ paid_by: "online", paid_at: clockAt(7, 20) }), change: hers }); await tap(page, /^1 star/); await tap(page, "Money back"); await see(page, /5 to 7 days/); await onSheet(page, n); });

// The city
each("ad-056", V, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "City"); await see(page, "Rohini Kitchen"); await check(page, n); });
each("ad-056p", V, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "City"); await tap(page, /Rahul Kumar/); await see(page, /26 said On time/); await onSheet(page, n); });
each("ai-a-call", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_rider_v1 = { today: 0, week: 14, said: { orders: 20, rider: 4.7, loved: [{ reason: "polite", n: 9 }], better: [], words: [] } }; } }); await tab(page, "City"); await tap(page, /Sunil/); await see(page, /9 said Polite/); await onSheet(page, n); });
each("ad-056n", V, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "City"); await tap(page, "Add name"); await page.getByLabel("Name", { exact: true }).fill("Vikas"); await page.getByLabel("Mobile number").fill("98765 00002"); await onSheet(page, n, { waits: true }); });
each("ad-056x", V, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "City"); await tap(page, /Rahul Kumar/); await tap(page, "Remove"); await see(page, "Remove Rahul Kumar?"); await onSheet(page, n); });
each("mm-056i", V2, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.invites = [{ id: "i1", email: "sunil@example.com", kind: "rider", kitchen_id: null, kitchen_name: null, created_at: on(26) }]; } }); await tab(page, "City"); await tap(page, "Send again to sunil@example.com"); await onSheet(page, n); });

// One kitchen
const hub = async (page: Page) => { await tab(page, "City"); await tap(page, /^Hauz Khas Kitchen/); };
each("ad-057", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.invites = []; } }); await hub(page); await see(page, "₹1,840"); await see(page, "10 dishes, 1 sold out"); await check(page, n); });
each("ad-057o", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.kitchens = [{ ...KITCHENS[0], active: false }]; x.state.people = PEOPLE.filter((p) => p.kind !== "kitchen"); x.state.offLog = [{ kitchen_id: "k-1", active: false, by_label: "amit@goserve.test", at: on(26, 21, 10), created_at: on(26, 21, 10) }]; } }); await hub(page); await see(page, /Turned off by/); await see(page, "10 dishes"); await check(page, n); });
each("ad-057m", V, async ({ context, page, n }) => { await open(context, page, n); await hub(page); await tap(page, /^Menu/); await see(page, "Poha"); await check(page, n); });
each("ad-057p", V, async ({ context, page, n }) => { await open(context, page, n); await tap(page, /^Photo of today/); await see(page, "Use it today"); await check(page, n); });
const OLDFORM = ".as-form.top .af:has(input[placeholder='14 digits']), .as-form.top + .as-by { display: none }";   // these two were drawn before the licence (CR-0171, so-058l): the rest of the page is held to them without it
each("ad-058", V, async ({ context, page, n }) => { await open(context, page, n); await hub(page); await tap(page, /^Details/); await see(page, "Where it is"); await page.addStyleTag({ content: OLDFORM }); await check(page, n); });
each("so-058l", V2, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.kitchens = [{ ...KITCHENS[0], phone: "9876500001", opens_at: "11:00:00" }]; } }); await hub(page); await tap(page, /^Details/); await see(page, "Where it is"); await check(page, n, { above: 566, known: [/icon extra: \d+,439 20×20/] }); });
each("ad-059", V, async ({ context, page, n }) => { await open(context, page, n); await hub(page); await tap(page, /^Remove this kitchen/); await see(page, "Finishes"); await onSheet(page, n, { waits: true }); });
each("ad-060", V, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "City"); await tap(page, "Add a kitchen"); await see(page, "Save kitchen"); await page.addStyleTag({ content: OLDFORM }); await check(page, n, { waits: true }); });
each("ad-061", V, async ({ context, page, n }) => { await open(context, page, n); await hub(page); await tap(page, /^Place and reach/); await expect(page.locator(".as-ring")).toBeVisible(); await check(page, n, { known: [/OpenStreetMap|box extra: 12,\d+ \d+×\d+/] }); });
each("ad-062", V, async ({ context, page, n }) => { await open(context, page, n); await hub(page); await tap(page, /^Menu/); await tap(page, "Add a dish"); await see(page, "Take or choose a photo"); await check(page, n, { waits: true }); });
each("ad-063x", V, async ({ context, page, n }) => { await open(context, page, n); await hub(page); await tap(page, /^Menu/); await tap(page, /^Veg thali/); await tap(page, "Delete this dish"); await see(page, "Delete Veg thali?"); await onSheet(page, n, { waits: true }); });

// A new person
const add = async (page: Page, kind: string) => { await tab(page, "City"); await tap(page, "Add a person"); await page.getByRole("button", { name: kind, exact: true }).click(); };
each("ad-064", V, async ({ context, page, n }) => { await open(context, page, n); await add(page, "Kitchen"); await page.getByLabel("Email").fill("sonu@example.com"); await page.getByLabel("Kitchen", { exact: true }).last().selectOption("k-1"); await check(page, n); });
const vikas = async (page: Page) => { await add(page, "Rider"); await page.getByLabel("Email").fill("vikas@example.com"); await page.getByLabel("Name", { exact: true }).fill("Vikas"); await page.getByLabel("Mobile number").fill("98765 00002"); };
each("ad-064r", V, async ({ context, page, n }) => { await open(context, page, n); await vikas(page); await check(page, n); });
each("ad-064i", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.inviteOnAdd = true; } }); await vikas(page); await tap(page, "Add person"); await see(page, "Vikas is added"); await check(page, n); });

// Numbers
type Lost = [kind: string, stage: string, n: number, dish?: string, pin?: string, hour?: number];
const lost = (list: Lost[]) => ({ orders: [], dishes: { d1: "Rajma chawal", d2: "Khichdi" }, lines: list.flatMap(([kind, stage, n, dish, pin, hour = 22], g) => Array.from({ length: n }, (_, i) => ({ id: `${g}-${i}`, kind, stage, kitchenId: kind === "not_served" ? null : "k-1", dishes: dish ? [{ id: dish, qty: 1 }] : [], pin: pin ?? null, at: new Date(2026, 9, 21 + (i % 6), hour, i).toISOString(), who: `w${g}-${i}` }))) });
const DAY_AI = { day: "2026-10-27", ended: [], no_ready: [], dark: [], plates: 100, left: 4 };
const YDAY = { day: "2026-10-26", plates: 0, left: 0, ended: [{ who: "customer", why: "too_long", n: 2 }, { who: "kitchen", why: "sold_out", n: 1 }, { who: "rider", why: "nobody", n: 1 }], no_ready: [{ kitchen_id: "k-1", kitchen: "Hauz Khas Kitchen", n: 2 }], dark: [{ rider_id: "r-1", name: "Rahul Kumar", from: new Date(2026, 9, 26, 19, 40).toISOString(), to: new Date(2026, 9, 26, 19, 58).toISOString() }] };
const numbers = async (context: BrowserContext, page: Page, n: string, past: boolean) => {
  await open(context, page, n, { change: (x) => { Object.assign(x.state.answers, { admin_ai_day_v1: (b: { p_day: string }) => (b.p_day === "2026-10-27" ? DAY_AI : YDAY), admin_missed_v1: past ? lost([["not_served", "look", 5, undefined, "201301"], ["kitchen_closed", "ask", 3], ["sold_out", "bill", 1, "d1"]]) : lost([["not_served", "look", 3, undefined, "201301"], ["kitchen_closed", "ask", 2], ["sold_out", "bill", 1, "d1"]]) });
    if (past) x.state.answers.admin_numbers_v1 = (b: { p_day: string }) => (b.p_day === "2026-10-26" ? { ...NUMBERS, day: "2026-10-26", cash_paise: 1047000, orders: 48, delivered: 44, cancelled: 4 } : NUMBERS); } });
  await tab(page, "Numbers"); if (past) await tap(page, "Yesterday"); await see(page, past ? "9 orders we could not take" : "6 orders we could not take"); await see(page, past ? "₹10,470" : "₹2,340");
};
const DATES = { "Monday, 27 Oct": "Tuesday, 27 Oct", "Sunday, 26 Oct": "Monday, 26 Oct" }, LOWER = (page: Page) => page.locator(".ks").evaluate((e) => e.scrollTo(0, 99999));
each("ai-a-numbers", V, async ({ context, page, n }) => { await numbers(context, page, n, false); await check(page, n, { alias: DATES }); });
each("ai-a-left", V, async ({ context, page, n }) => { await numbers(context, page, n, false); await LOWER(page); await check(page, n, { alias: DATES }); });
each("ai-a-yesterday", V, async ({ context, page, n }) => { await numbers(context, page, n, true); await check(page, n, { alias: DATES }); });
each("ai-a-missing", V, async ({ context, page, n }) => { await numbers(context, page, n, true); await see(page, "Missing in our record");
  // The drawing ends with what is new. The page keeps Is it working? and the kitchens of that day below it, as before.
  await page.evaluate(() => { let e: Element | null = [...document.querySelectorAll(".ks-group")].find((h) => h.textContent === "Is it working?")!; while (e) { (e as HTMLElement).style.display = "none"; e = e.nextElementSibling; } });
  await LOWER(page); await check(page, n, { alias: DATES }); });

// The drawing says "3 to 9" for 128 who asked and 86 who looked; the rule counts three looks as one ask, so the true words are "2 to 6".
const BAND = { "About 3 to 9 orders a day": "About 2 to 6 orders a day", "3 to 9": "2 to 6" };
// Orders we missed, a place, where to open next. The map is a real one here: its bubbles stand where the pins lie, so only the drawing's painted places differ.
const AT: Record<string, { lat: number; lng: number }> = { "201301": { lat: 28.6260, lng: 77.3690 }, "201309": { lat: 28.6170, lng: 77.3560 }, "201307": { lat: 28.6140, lng: 77.3680 }, "122001": { lat: 28.46, lng: 77.03 }, "110085": { lat: 28.71, lng: 77.11 }, "201304": { lat: 28.501, lng: 77.501 } };
const people = (pin: string, asked: number, looked: number) => ({ pin, day: "2026-10-20", askers: asked, lookedNotAsked: looked });
const NEXT = { pinDays: [people("201301", 60, 36), people("201309", 40, 31), people("201307", 28, 19), people("201304", 88, 0)], centres: AT, waiting: { "201301": 60 }, places: [{ id: "p-62", name: "Shop in Sector 62", lat: 28.6190, lng: 77.3640, rentPaise: 2800000 }, { id: "p-50", name: "Shop in Sector 50", lat: 28.5, lng: 77.5, rentPaise: 2000000 }] };
const WEEK = lost([["not_served", "look", 14, undefined, "201301", 13], ["not_served", "look", 7, undefined, "110085", 14], ["not_served", "look", 4, undefined, "122001", 15], ["kitchen_closed", "ask", 7], ["sold_out", "bill", 4, "d1"], ["sold_out", "bill", 2, "d2"]]);
const MAP = [/box (missing|extra): \d+,\d+ (3\d|196|197|40|1\d\d)×(34|16|196|197|40|1\d\d)|words (missing|moved|extra): “(14|7|4|96|71|47|© OpenStreetMap)”|icon (missing|moved|extra): \d+,\d+ (20×20|22×22)|photo (missing|extra|moved)|(box|button) extra: 20,112 372×(190|268)|type size: “(14|7|4)”|colour: “(14|7|4)”|“© OpenStreetMap”/];
const missed = async (context: BrowserContext, page: Page, n: string) => { await open(context, page, n, { change: (x) => { Object.assign(x.state.answers, { admin_ai_day_v1: DAY_AI, admin_missed_v1: WEEK, admin_next_v1: NEXT }); x.state.kitchens = KITCHENS.map((k) => (k.name === "Green Park Kitchen" ? { ...k, lat: 28.557, lng: 77.206 } : { ...k })); } }); await tab(page, "Numbers"); await tap(page, /could not take/); await see(page, "Where to open next"); };
each("ai-a-missed", V, async ({ context, page, n }) => { await missed(context, page, n); await check(page, n, { known: MAP, alias: BAND }); });
each("ai-a-place", V, async ({ context, page, n }) => { await missed(context, page, n); await tap(page, "Add a place"); await page.getByLabel("Name").fill("Shop in Sector 62"); await page.getByLabel("Rent for a month").fill("28000"); await page.locator(".ks").evaluate((e) => { (document.activeElement as HTMLElement).blur(); e.scrollTo(0, 0); }); await check(page, n, { known: MAP }); });
each("ai-a-next", V, async ({ context, page, n }) => { await missed(context, page, n); await tap(page, /^Shop in Sector 62/); await see(page, "What we know about this place"); await check(page, n, { known: MAP, alias: { ...BAND, "Green Park Kitchen · 19 km": "Green Park Kitchen · 17 km" } }); });

// The menu with advice (CR-0144). Four weeks of made-up sales: the thali sells 14 a day and leaves 47 rupees, the rajma 11, the uttapam hardly one.
const WEEKS = (n: Partial<Record<string, number>>, price: Record<string, number>) => Object.entries(n).flatMap(([dish, k]) => Array.from({ length: 28 }, (_, i) => ({ dish, price: price[dish], at: new Date(2026, 9, 26 - i, 13).toISOString(), n: k })));
const RATE = (dish: string, stars: number, n: number) => Array.from({ length: n }, (_, i) => ({ orderId: `${dish}-${stars}-${i}`, kitchenId: "k-1", ratedAt: on(26, 14), foodScore: stars, comment: null, dishIds: [dish] }));
const COST = (o: Record<string, number>) => Object.entries(o).map(([dishId, r]) => ({ dishId, costPaise: r * 100, fromDay: "2026-09-01", savedAt: "2026-09-01T10:00:00Z" }));
const MENUAI = (o: object = {}) => ({ now: on(27, 9, 25), hours: { opens: "08:00:00", closes: "23:00:00" }, lines: WEEKS({ d0: 14, d1: 11, d2: 9, d3: 9, d4: 8, d5: 8, d6: 8, d7: 1, d8: 9, d9: 8 }, { d0: 12500, d1: 11000, d2: 11000, d3: 11000, d4: 9500, d5: 8000, d6: 8000, d7: 9500, d8: 11000, d9: 6000 }), costs: COST({ d0: 78, d1: 69, d2: 40, d3: 40, d4: 30, d5: 20, d6: 20, d7: 70, d8: 40 }),
  ratings: [...RATE("d0", 5, 30), ...RATE("d7", 1, 5), ...RATE("d7", 3, 9), ...RATE("d3", 5, 20)], likes: { d0: { yes: 45, of: 50 }, d1: { yes: 12, of: 20 } }, said: [{ dish: "d1", reason: "cold", n: 3 }], prices: [], off: [], cards: [], ...o });
const menuOf = async (context: BrowserContext, page: Page, n: string, ai: object, dish?: RegExp, price?: number) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_menu_ai_v1 = ai; x.state.menu = (x.state.menu as { id: string }[]).map((d) => ({ ...d, available: true, ran_out_at: null, ...(d.id === "d0" && price ? { price_paise: price } : {}), ...(d.id === "d1" ? { description: "Slow-cooked rajma, steamed rice" } : {}) })); } }); await hub(page); await tap(page, /^Menu/); await see(page, "Veg thali"); if (dish) { await tap(page, dish); await see(page, "Dish name"); } };
each("ai-a-menu", V, async ({ context, page, n }) => { await menuOf(context, page, n, MENUAI()); await see(page, "Needs a look");
  if (n === "ai-a-menu-s") return check(page, n);
  await still(page);
  const price = await ownLines(page, page.locator("button", { hasText: "Poha" }).locator("span.m"), { text: "₹60", night: n.endsWith("-n"), font: [17, "700", "DM Mono"], words: [[342, 809, 28, 21], [345, 811, 32, 23]] });
  await check(page, n, { known: price.known }); await price.still(); });
each("ai-a-dish", V, async ({ context, page, n }) => { await menuOf(context, page, n, MENUAI(), /^Veg thali/); await see(page, "Try ₹135"); await check(page, n); });
each("ai-a-dish0", V, async ({ context, page, n }) => { await menuOf(context, page, n, MENUAI({ lines: [], ratings: [], likes: {}, said: [], costs: [] }), /^Veg thali/); await page.getByLabel("It costs us").fill("78"); await check(page, n, { waits: true }); });
each("ai-a-dish-used", V, async ({ context, page, n }) => { await menuOf(context, page, n, MENUAI(), /^Veg thali/); await tap(page, "Use it"); await see(page, "₹135 is filled in"); await page.getByLabel("Price").evaluate((e) => (e as HTMLElement).focus({ preventScroll: true })); await check(page, n, { waits: true }); });
each("ai-a-dish-after", V, async ({ context, page, n }) => {
  const old = Array.from({ length: 28 }, (_, i) => ({ dish: "d0", price: 12500, at: new Date(2026, 8, 28 - i, 13).toISOString(), n: 14 }));
  await menuOf(context, page, n, MENUAI({ lines: [...old, ...WEEKS({ d0: 14, d3: 9 }, { d0: 13500, d3: 11000 })], prices: [{ dish: "d0", at: new Date(2026, 8, 29, 9).toISOString(), old: 12500, new: 13500 }] }), /^Veg thali/, 13500); await see(page, "Since ₹135: about the same orders"); await check(page, n);
});
each("ai-a-dish-fix", V, async ({ context, page, n }) => { await menuOf(context, page, n, MENUAI(), /^Rajma chawal/); await see(page, "Fix the food first"); await check(page, n); });
each("ai-a-cook", V, async ({ context, page, n }) => {
  await menuOf(context, page, n, MENUAI(), /^Rajma chawal/); await tap(page, "How it is cooked");
  for (const [l, x] of [["Plates in a full pot", "12"], ["Smallest pot", "4"], ["Cooks in", "45"], ["Stays good for", "90"]]) await page.getByLabel(l).fill(x);
  await check(page, n, { known: [/words (missing|extra): “(45|90)( min)?”|“min”|words missing: “(12|4)” at \d+,2[56]\d/] });
});

// Riders by the hour, the pin, the risk line, who decides (CR-0145, 0146).
const DAYS4 = ["2026-10-20", "2026-10-13", "2026-10-06", "2026-09-29"], HOURS = (n: Record<number, number>) => Object.fromEntries(DAYS4.flatMap((d) => Object.entries(n).map(([h, x]) => [`${d}T${h.padStart(2, "0")}`, x])));
const RIDERSAI = { day: "2026-10-27", orders: { "k-1": HOURS({ 18: 1, 19: 3, 20: 5, 21: 3, 22: 1 }) }, special: [], trip_min: null };
const three = (x: Net) => { x.state.riders = (x.state.riders as { user_id: string }[]).map((r) => (r.user_id === "r3" ? { ...r, name: "Vikas", phone: "9876500002" } : r)); };
const allOn = (x: Net) => { x.state.riders = (x.state.riders as { online: boolean }[]).map((r) => ({ ...r, online: true })); };
each("ai-a-city", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { three(x); x.state.answers.admin_riders_ai_v1 = RIDERSAI; } }); await tab(page, "City"); await see(page, "8 to 9 pm needs 3 riders"); await check(page, n); });
each("ai-a-cityok", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { three(x); x.state.answers.admin_riders_ai_v1 = RIDERSAI; allOn(x); } }); await tab(page, "City"); await see(page, "3 riders online"); await check(page, n); });
each("ai-a-hours", V, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { three(x); x.state.answers.admin_riders_ai_v1 = RIDERSAI; } }); await tab(page, "City"); await tap(page, /needs 3 riders/); await see(page, "Who can come"); await check(page, n); });
const STOP = (i: number) => ({ order: `p${i}`, who: "w", name: "Dev", kitchen: "Green Park", pin: { lat: 28.62, lng: 77.36 }, arriving: null, delivered: on(26 - i, 20), fixes: [{ at: on(26 - i, 20), lat: 28.62080, lng: 77.36085 }] });
const withPin = async (context: BrowserContext, page: Page, n: string) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_pins_v1 = [STOP(0), STOP(1), STOP(2)]; x.state.answers.admin_orders_v1 = { ...DAY, needs: [LATE, { ...STARS, dish: "Rajma chawal" }, PHOTO] }; } }); await see(page, "The pin looks wrong"); };
each("ai-a-orders", V, async ({ context, page, n }) => { await withPin(context, page, n); await check(page, n); });
each("ai-a-pin", V, async ({ context, page, n }) => { await withPin(context, page, n); await tap(page, /^The pin looks wrong/); await see(page, "120 m apart"); await check(page, n, { known: [/words (missing|moved|extra): “(The rider's spot|Dev's pin|© OpenStreetMap)”|icon (missing|moved|extra): \d+,\d+ 40×40|box (missing|extra): \d+,\d+ \d+×(2\d|3\d|40|16) |(photo|box|line|icon) (missing|extra|moved): 20,1\d\d |photo/] }); });
each("ai-a-risk", V, async ({ context, page, n }) => {
  const KARAN = ONE("7c44", "Karan", "9876543213", "placed", clockAt(9, 2), { items: [IT("Veg thali", 4, 125), IT("Rajma chawal", 1, 110)], total_paise: 63000, bill: { items_paise: 61000, fees: { delivery_paise: 2000 } } });
  await open(context, page, n, { one: KARAN, change: (x) => { x.state.answers.admin_orders_v1 = { ...DAY, orders: [{ ...DAY.orders[0], id: KARAN.id, name: "Karan" }, ...DAY.orders] }; x.state.answers.admin_risk_v1 = { pastDelivered: 0, pastRefused: 0, pastNotHome: 0, pastMoneyNotCollected: 0, ordersLast60Min: 0, billRs: 630, firstOrder: true, placedHour: 9, payAtDoor: true }; } });
  await tap(page, /^Karan/); await see(page, "Worth a look"); await check(page, n);
});
const JUDGED = Array.from({ length: 212 }, (_, i) => ({ id: `l${i}`, kind: "promise", kitchenId: "k-1", at: new Date(2026, 9, 11 + (i % 16), 13, i % 60).toISOString(), chose: { promisedMin: 45 }, shadow: { adviser: "promise_p80", version: "1", ms: 4, chose: { status: "ok", promisedMin: i < 136 ? 30 : 60 } }, outcome: { tookMin: i < 136 ? 31 : 44 } }));
const SEATS = (o: object = {}) => ({ seats: [], watching: ["rider_choice", "promise"], lines: JUDGED, ...o });
const who = async (context: BrowserContext, page: Page, n: string, seats: object) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_seats_v1 = seats; x.state.kitchens = KITCHENS.map((k, i) => ({ ...k, active: i === 0 })); } }); await tab(page, "Settings"); await tap(page, /^Who decides/); await see(page, "Which order looks risky"); };
each("ai-a-who", V, async ({ context, page, n }) => { await who(context, page, n, SEATS()); await check(page, n); });
// Drawn for the choice of a rider; a model can be judged there only by what happened to the order it did not get, so the page is held to its drawing with the promised minutes.
const SEATED: More = { alias: { "Which rider": "Minutes we promise", "It takes the free rider with the fewest trips today.": "It says the same minutes for every order in the city.", "Never a rider who is offline or full": "Never under 25 or over 60 minutes", "3 failures in a row": "Too few orders at this hour", "The rule decides for 10 minutes": "The rule decides" }, known: [/words (wider|narrower)|It takes the free rider|“today\.”|It says the same minutes|“the city\.”/] };
each("ai-a-seat", V, async ({ context, page, n }) => { await who(context, page, n, SEATS()); await tap(page, /^The minutes we promise/); await see(page, "The model beside it"); await check(page, n, SEATED); });
each("ai-a-seaton", V, async ({ context, page, n }) => { await who(context, page, n, SEATS({ seats: [{ key: "seat:promise:k-1", version: 1, created_at: on(27, 9), value: { kind: "promise", kitchenId: "k-1", mode: "decide", adviser: "promise_p80@1", dailyCap: 0, by: "o", at: on(27, 9), yes: { by: "o", at: on(27, 9), note: "yes" } } }] })); await tap(page, /^The minutes we promise/); await see(page, "The model decides"); await check(page, n, SEATED); });

// Settings
each("ai-a-settings", V, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "Settings"); await see(page, "4 photos"); await see(page, "Who decides"); await check(page, n); });
each("so-074s", V2, async ({ context, page, n }) => { await open(context, page, n); await tab(page, "Settings"); await see(page, "4 photos"); await page.locator(".ks").evaluate((e) => e.scrollTo(0, 99999)); await check(page, n, { alias: { "1": "3" } }); });
const setting = async (page: Page, w: string | RegExp) => { await tab(page, "Settings"); await tap(page, w); };
each("ad-067pay", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Payment methods/); await see(page, "Not set up yet"); await see(page, /Last changed/); await check(page, n); });
each("ad-067fees", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Delivery fee/); await see(page, /set by/); await page.getByLabel("Delivery fee").fill("25"); await check(page, n); });
each("ad-067offers", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Offers/); await see(page, /set by/); await check(page, n); });
each("ad-067rider", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Rider app/); await see(page, "Who gets the next order"); await expect(page.getByText("7", { exact: true })).toBeVisible(); await check(page, n); });
each("ad-067codes", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Hand-over/); await see(page, /Last changed/); await check(page, n); });
each("ad-067login", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Login/); await see(page, /Last changed/); await check(page, n); });
each("ad-067support", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Support/); await see(page, /Set by/); await check(page, n); });
each("ad-067w", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Welcome photos/); await see(page, "Dal, poured hot"); await check(page, n); });
each("ad-067b", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Menu banner/); await see(page, "Puri sabzi"); await check(page, n); });
each("ad-067x", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Welcome photos/); await tap(page, /^Photo 2/); await see(page, "Show earlier"); await check(page, n); });

// Is everything working?
each("so-074", V, async ({ context, page, n }) => { await open(context, page, n); await setting(page, /^Is everything/); await see(page, "Paying online"); await check(page, n); });
each("so-074x", V2, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_working_v1 = { ...WORK, stopped_at: ago(3) }; } }); await setting(page, /^Is everything/); await see(page, "Send details"); await check(page, n); });
each("so-074o", V2, async ({ context, page, n }) => { await open(context, page, n, { change: (x) => { x.state.answers.admin_orders_v1 = { ...DAY, orders: [R("7c3e", "Meera", 1, "preparing", 38000, ago(12))], needs: [{ kind: "stopped", at: new Date(2026, 9, 27, 9, 2).toISOString() }, { ...LATE, order: id("7c41"), name: null }] }; } }); await see(page, "Orders cannot come in"); await check(page, n, { alias: { "Monday, 27 Oct": "1 live, 11 done today" }, known: [/words (missing|extra): “Hauz Khas Kitchen( · ₹380)?”|words missing: “2” at 79,855|words extra: “1” at 79/] }); });

// The simulator
const sim = (x: Net) => { Object.assign(x.state.sim, { enabled: true }); };
each("ad-068", V, async ({ context, page, n }) => { await open(context, page, n, { change: sim }); await setting(page, /^Simulator/); await see(page, "137"); await check(page, n); });
each("ad-068k", V, async ({ context, page, n }) => { await open(context, page, n, { change: sim }); await setting(page, /^Simulator/); await see(page, "137"); await tap(page, /^Kitchens/); await see(page, "Turn an order away"); await check(page, n); });
each("ad-069", V, async ({ context, page, n }) => { await open(context, page, n, { change: sim }); await setting(page, /^Simulator/); await tap(page, /^Clear everything/); await see(page, "Clear everything?"); await onSheet(page, n, { waits: true }); });
each("mm-068b", V2, async ({ context, page, n }) => { await open(context, page, n, { change: sim }); await setting(page, /^Simulator/); await see(page, "137"); await tap(page, /^Reset the city/); await see(page, "Reset the city?"); await onSheet(page, n, { waits: true }); });
