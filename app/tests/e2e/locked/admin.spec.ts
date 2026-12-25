// Stage 7 of the locked design: the whole admin app (CR-0124 to 0137, 0143, 0145, 0146, 0150, 0153, 0171, 0177). The pictures of the AI cards (ai-a-*) that wait for stage 9 are not here.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { ago, B, clockAt, DAY, id, IT, KITCHENS, LATE, MEERA, on, ONE, OWNER, PEOPLE, R, RAHUL, SAID, STARS, WORK, admin, type Net } from "../adminCity";
import { locked, type Options } from "./locked";
import { phoneOf } from "./moment";

// What the drawings painted as plain boxes is a real button, link or field here.
const PAINTED = /button extra: “/, TOP = /box extra: 0,101 (412|360)×/, CUE = /edge: 0,\d+ (412|360)×37/;
const DOOR = /box missing: 0,(0|107) (412|360)×(108|74)|box extra: 0,0 (412|360)×181|words missing: “By continuing|words extra: “(By continuing you agree to our|Terms|and|Privacy)”/, GOOGLE = /box extra: \d+,\d+ 32×32 ground 255,255,255|photo moved: \d+,\d+ 20×20|words moved: “Continue with Google” by 6,0/;   // as in the kitchen's (kitchen.spec.ts)
const KNOWN = [PAINTED, TOP, CUE];
// Lines that lie half under See below: the drawing's hairline cuts them a few pixels lower than the app's (CR-0024). Named one by one, so that nothing else can hide there.
const UNDER: Record<string, RegExp> = { "ad-054-d": /“›” at 385,790/, "ad-054-n": /“›” at 385,790/, "ad-054-s": /box extra: 20,536 44×39/, "ad-054q-s": /“7:25 am” at 274,519|“Hauz Khas Kitchen · ₹255” at 76,521/, "ad-055-s": /“Customer · 98765 43210” at 76,498/, "ad-068-s": /“Riders” at 76,502/, "ai-a-photo-s": /“Flat 4, 2nd floor, Green Park” at 36,494/, "ai-a-said-s": /“Near the park gate” at 36,494/, "so-074-s": /“Not yet” at 292,500/ };
const open = async (context: BrowserContext, page: Page, name: string, o: Parameters<typeof admin>[2] = {}) => { await phoneOf(context, page, name); return admin(context, page, o); };
// A word that the drawing paints inside a field is the field's own value here (or its hint): it is looked for there, and only then the picture may miss it.
const typed = async (page: Page): Promise<RegExp[]> => (await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".as-form input, .as-form select, .as-sheet input, .as-num, .as-find input")].map((e) => {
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
const SOON = [/could not take|3 too far|Food left over|Of 100 plates|words missing: “(›|4)”|(icon|box|button|photo)s? missing: \d+,(38\d|39\d|40\d)/];   // the yellow row of the missed orders and the plates left over come with stage 9
each("ai-a-numbers", V, async ({ context, page, n }) => {
  await open(context, page, n); await tab(page, "Numbers"); await see(page, "₹2,340");
  await page.locator(".as-gap").evaluate((e) => { const d = document.createElement("div"); d.style.height = "69px"; d.style.flex = "none"; e.after(d); });   // the room of that row, so that the rest is held to its place
  await check(page, n, { known: SOON, alias: { "Monday, 27 Oct": "Tuesday, 27 Oct" } });
});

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
