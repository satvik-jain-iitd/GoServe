// Stage 9: what stands between the copied logic (src/brain) and the screens: the kitchen's day ahead, its count, the orders we missed, where to open next, and the silent line of a missed order.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addPlace, bandLine, bandShort, bubblesOf, endedRows, farWords, leftOf100, missedOf, missedSub, missedTitle, missedWhy, nearest, rankedOf, readDayAi, readyToTell, tellArea, type DayAi, type MissedRead, type NextRead } from "../../src/lib/adminMissed";
import { countedLine, dayAhead, hours, leftRows, platesLine, potNow, readKitchenAi, saveLeft, setCooked, setLeft, type KitchenAi } from "../../src/lib/aiKitchen";
import { forgetLooks, noteLost } from "../../src/lib/lostDemand";
import type { KitchenRow } from "../../src/lib/admin";

const DAY = "2026-10-27", BEFORE = ["2026-10-20", "2026-10-13", "2026-10-06", "2026-09-29"];
const slots = (n: Record<number, number>, days = BEFORE) => Object.fromEntries(days.flatMap((d) => Object.entries(n).map(([h, x]) => [`${d}T${String(h).padStart(2, "0")}`, x])));
const AI = (o: Partial<KitchenAi> = {}): KitchenAi => ({ day: DAY, orders: slots({ 13: 6, 20: 12 }), dishes: { d1: slots({ 13: 6, 20: 10 }) }, special: [], cards: [], pots: null, sold: {}, kept: {}, counts: [], ...o });
const CARD = { dishId: "d1", dishName: "Dal", mode: "batch" as const, portionsPerBatch: 10, smallestBatch: 5, cookMin: 40, holdMin: 120 };
const at = (h: number, m = 0) => Date.UTC(2026, 9, 27, h, m) - 330 * 60_000;

describe("the kitchen's day ahead", () => {
  it("adds the hours of the same weekdays and names the busiest one", () => {
    const d = dayAhead(AI(), "k")!;
    expect([d.orders, d.busiest, d.plates]).toEqual([18, "8 to 9 pm", { d1: 16 }]);
    expect(platesLine(d, "d1")).toBe("About 16 plates");   // no start time without How it is cooked
    expect(platesLine(d, "d9")).toBeNull();
  });
  it("says nothing with too few days, without orders, or on a festival", () => {
    expect(dayAhead(AI({ orders: slots({ 20: 12 }, BEFORE.slice(0, 2)), dishes: {} }), "k")).toBeNull();
    expect(dayAhead(AI({ orders: {}, dishes: {} }), "k")).toBeNull();
    expect(dayAhead(AI({ special: [{ day: DAY, kind: "festival" }] }), "k")).toBeNull();
  });
  it("tells the pot to start five minutes before its time, and never for a dish that is off", () => {
    const d = dayAhead(AI({ cards: [CARD] }), "k", { d1: "Dal" })!, first = Date.parse(d.pots[0].startBy);
    expect(platesLine(d, "d1")).toMatch(/^About 16 plates · start \d+:\d\d (am|pm)$/);
    expect(potNow(d, first - 6 * 60_000, new Set())).toBeNull();
    expect(potNow(d, first - 4 * 60_000, new Set())?.dishId).toBe("d1");
    expect(potNow(d, first - 4 * 60_000, new Set(["d1"]))).toBeNull();
    expect(potNow(d, Date.parse(d.pots.at(-1)!.readyBy), new Set())).toBeNull();
  });
  it("writes the hours as people say them", () => { expect([hours(20, 21), hours(11, 12), hours(23, 0), hours(0, 1)]).toEqual(["8 to 9 pm", "11 am to 12 pm", "11 pm to 12 am", "12 to 1 am"]); });
  it("shows nothing when the server has no AI part", async () => {
    expect(await readKitchenAi({ rpc: vi.fn(async () => ({ data: null, error: { code: "PGRST202" } })) } as never, "k")).toBeNull();
    expect(await readDayAi({ rpc: vi.fn(async () => ({ data: null, error: { code: "PGRST202" } })) } as never, DAY)).toBeNull();
    expect(await readDayAi({ rpc: vi.fn(async () => ({ data: [], error: null })) } as never, DAY)).toBeNull();
  });
});

describe("What is left?", () => {
  const dishes = [{ id: "d1", name: "Dal" }, { id: "d2", name: "Roti" }, { id: "d3", name: "Kheer" }];
  it("asks only for dishes sold today or kept from yesterday, never for what is made to order", () => {
    const r = leftRows(AI({ sold: { d1: 9, d2: 30 }, kept: { d3: 2 }, cards: [{ ...CARD, dishId: "d2", mode: "to_order" }] }), dishes);
    expect(r.map((x) => [x.dish, x.sold, x.cooked])).toEqual([["d1", 9, 9], ["d3", 0, 0]]);
  });
  it("lets Cooked follow what is left until the kitchen corrects it", () => {
    const [r] = leftRows(AI({ sold: { d1: 9 } }), dishes), three = setLeft(r, 3);
    expect([three.left, three.cooked, three.fixed]).toEqual([3, 12, false]);
    const said = setCooked(three, 15);
    expect([said.cooked, said.fixed, setLeft(said, 4).cooked]).toEqual([15, true, 15]);
    expect(setCooked(three, 1).cooked).toBe(3);   // never less than what is left
    expect(setLeft(r, -1).left).toBe(0);
  });
  it("does not save plates without a place where they go, and saves all dishes together", async () => {
    const rpc = vi.fn(async (_: string, _a: object) => ({ data: { ok: true }, error: null })), c = { rpc } as never, rows = leftRows(AI({ sold: { d1: 9 } }), dishes).map((r) => setLeft(r, 2));
    expect(await saveLeft(c, "k", DAY, rows, null)).toBe("Say where the plates go."); expect(rpc).not.toHaveBeenCalled();
    expect(await saveLeft(c, "k", DAY, rows, "staff_meal")).toBeNull();
    expect(rpc.mock.calls[0][1]).toEqual({ p_kitchen: "k", p_lines: [{ dish: "d1", cooked: 11, left: 2, went: "staff_meal" }] });
    expect(await saveLeft({ rpc: async () => ({ data: null, error: {} }) } as never, "k", DAY, rows, "thrown")).toBe("Could not save. Tap Save again.");
  });
  it("says when it was counted, and where it went only when all went one way", () => {
    const c = (left: number, went: "staff_meal" | "thrown" | null) => ({ dish: `${left}`, cooked: 9, left, went, at: "2026-10-27T17:50:00Z" });
    expect(countedLine([c(3, "staff_meal"), c(0, null)])).toBe("Counted at 11:20 pm · staff eat them");
    expect(countedLine([c(3, "staff_meal"), c(1, "thrown")])).toBe("Counted at 11:20 pm");
  });
});

type L = MissedRead["lines"][number];
const line = (i: number, kind: L["kind"], stage: L["stage"], o: Partial<L> = {}): L => ({ id: String(i), kind, stage, kitchenId: kind === "not_served" ? null : "k1", dishes: [], pin: null, at: new Date(at(22, i % 60)).toISOString(), who: `w${i}`, ...o });
const read = (lines: L[], orders: MissedRead["orders"] = []): MissedRead => ({ lines, orders, dishes: { d1: "Rajma chawal" } });
describe("the orders we could not take", () => {
  it("counts a real wish, not every look", () => {
    expect(missedOf(read([line(1, "not_served", "look"), line(2, "kitchen_closed", "look"), line(3, "kitchen_closed", "ask"), line(4, "sold_out", "look"), line(5, "sold_out", "bill"), line(6, "too_busy", "place")])).map((x) => x.id)).toEqual(["1", "3", "5", "6"]);
  });
  it("counts one person's tries within half an hour once, and not at all when he ordered soon after", () => {
    const two = [line(1, "sold_out", "bill", { who: "a", dishes: [{ id: "d1", qty: 1 }] }), line(9, "sold_out", "bill", { who: "a", dishes: [{ id: "d1", qty: 1 }] })];
    expect(missedOf(read(two))).toHaveLength(1);
    expect(missedOf(read(two, [{ who: "a", kitchenId: "k1", at: new Date(at(22, 20)).toISOString(), dishIds: ["d2"] } as never]))).toHaveLength(0);
  });
  it("puts them in words, and hides what fewer than three people did", () => {
    const l = [...[1, 2, 3].map((i) => line(i, "not_served", "look", { pin: "201301" })), line(4, "not_served", "look", { pin: "110085" }), line(5, "kitchen_closed", "ask"), line(6, "kitchen_closed", "ask"), line(7, "sold_out", "bill", { dishes: [{ id: "d1", qty: 1 }] })];
    expect([missedTitle(1), missedTitle(7), missedSub(l)]).toEqual(["1 order we could not take", "7 orders we could not take", "4 too far · 2 closed · 1 sold out"]);
    expect(missedWhy(l, { d1: "Rajma chawal" }).map((w) => [w.title, w.sub, w.n])).toEqual([["Too far from a kitchen", "Most in 201301", 4], ["The kitchen was closed", "Most from 10 to 11 pm", 2], ["A dish was sold out", "Rajma chawal once", 1]]);
    expect(missedWhy(l.slice(3, 4), {})[0].sub).toBeUndefined();
    expect(bubblesOf(l, { "201301": { lat: 1, lng: 2 }, "110085": { lat: 3, lng: 4 } })).toEqual([{ lat: 1, lng: 2, n: 3 }, { lat: 3, lng: 4, n: null }]);
  });
});

const KITCHEN = (o: object) => ({ id: "k1", name: "Green Park Kitchen", active: true, pin_codes: ["110016"], lat: 28.55, lng: 77.2, radius_m: 2500, ...o }) as unknown as KitchenRow;
const PLACE = { id: "p", name: "Shop", lat: 28.619, lng: 77.364, rentPaise: 2_800_000 };
const NEXT = (o: Partial<NextRead> = {}): NextRead => ({ pinDays: [{ pin: "201301", day: "2026-10-20", askers: 60, lookedNotAsked: 30 }], centres: { "201301": { lat: 28.62, lng: 77.365 } }, waiting: { "201301": 60 }, places: [PLACE], ...o });
describe("where to open next", () => {
  it("scores a place from the people inside its ring, and gives nothing for people a kitchen already reaches", () => {
    const [r] = rankedOf(NEXT(), [KITCHEN({})], at(12)); expect([r.askers, r.lookedNotAsked, bandLine(r.band.chose), bandShort(r.band.chose)]).toEqual([60, 30, "About 1 to 3 orders a day", "1 to 3"]);
    expect(rankedOf(NEXT(), [KITCHEN({ pin_codes: ["201301"] })], at(12))[0]?.askers ?? 0).toBe(0);
    expect([bandLine({ lo: 0, hi: 0.4 }), bandShort({ lo: 0, hi: 0.4 })]).toEqual(["Less than 1 order a day", "Under 1"]);
  });
  it("offers the message only when a kitchen reaches the people who wait", () => {
    expect(readyToTell(PLACE, NEXT(), [KITCHEN({})])).toEqual({ pins: [], people: 0 });
    expect(readyToTell(PLACE, NEXT(), [KITCHEN({ pin_codes: ["201301"] })])).toEqual({ pins: ["201301"], people: 60 });
    expect(readyToTell(PLACE, NEXT(), [KITCHEN({ lat: 28.62, lng: 77.36 })]).people).toBe(60);
    expect(readyToTell(PLACE, NEXT(), [KITCHEN({ lat: 28.62, lng: 77.36, active: false })]).people).toBe(0);
  });
  it("names the nearest working kitchen", () => {
    expect([nearest(PLACE, [KITCHEN({}), KITCHEN({ name: "Off", active: false, lat: 28.62, lng: 77.364 })]), nearest(PLACE, [])]).toEqual(["Green Park Kitchen · 18 km", null]);
    expect([farWords(40), farWords(640), farWords(2000), farWords(2540), farWords(17_600)]).toEqual(["100 m", "600 m", "2 km", "2.5 km", "18 km"]);
  });
  it("saves rent in paise, stops telling at the first no, and passes the server's words on", async () => {
    const rpc = vi.fn(async (_n: string, _a: object) => ({ data: { ok: true } as object, error: null })), c = { rpc } as never;
    expect(await addPlace(c, " Shop ", PLACE, 28_000)).toBeNull(); expect(rpc.mock.calls[0]).toEqual(["candidate_place_add_v1", { p_name: "Shop", p_lat: 28.619, p_lng: 77.364, p_rent_paise: 2_800_000, p_note: null }]);
    rpc.mockResolvedValue({ data: { ok: false, message: "No kitchen reaches it." }, error: null }); rpc.mockClear();
    expect(await tellArea(c, ["201301", "201302"], "Sector 62")).toBe("No kitchen reaches it."); expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe("the day's page", () => {
  const D = (o: Partial<DayAi>): DayAi => ({ day: DAY, ended: [], no_ready: [], dark: [], plates: 0, left: 0, ...o });
  it("says why orders ended and by whom, also for a word it does not know", () => {
    expect(endedRows(D({ ended: [{ who: "customer", why: "too_long", n: 2 }, { who: "none", why: "no_answer_kitchen", n: 1 }, { who: "kitchen", why: "new_word", n: 1 }] })).map((r) => [r.title, r.sub, r.n])).toEqual([["It takes too long", "Said by the customer", 2], ["The kitchen did not answer", "Ended by itself", 1], ["No reason given", "Said by the kitchen", 1]]);
  });
  it("shows the food left over only when somebody counted", () => { expect([leftOf100(D({})), leftOf100(D({ plates: 50, left: 2 })), leftOf100(D({ plates: 10, left: 0 }))]).toEqual([null, "4", "0"]); });
});

describe("the silent line of a missed order", () => {
  const rpc = vi.fn(async (_n: string, _a: object) => ({ data: null, error: null })), c = { rpc } as never;
  beforeEach(() => { rpc.mockClear(); forgetLooks(); });
  it("writes a look once for each place, and every real ask", () => {
    for (let i = 0; i < 3; i++) noteLost(c, { code: "not_served", stage: "look", pin: "201301" });
    noteLost(c, { code: "not_served", stage: "look", pin: "201302" }); noteLost(c, { code: "kitchen_closed", stage: "ask", kitchen: "k" }); noteLost(c, { code: "kitchen_closed", stage: "ask", kitchen: "k" });
    expect(rpc).toHaveBeenCalledTimes(4);
  });
  it("sends ids only, never a wrong pin, and nothing for a refusal he can mend", () => {
    noteLost(c, { code: "sold_out", stage: "bill", kitchen: "k", pin: "here", bag: [{ id: "d1", qty: 2 }] });
    expect(rpc.mock.calls[0]).toEqual(["lost_demand_add_v1", { p_kind: "sold_out", p_stage: "bill", p_kitchen: "k", p_dishes: [{ id: "d1", qty: 2 }], p_pin: null }]);
    noteLost(c, { code: "price_changed", stage: "place" }); expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("never disturbs him when the line cannot be written", async () => {
    noteLost({ rpc: () => Promise.reject(new Error("offline")) } as never, { code: "sold_out", stage: "bill" }); await new Promise((r) => setTimeout(r, 0));
  });
});
