// CR-0147: the three parts that sleep in the web app, and what wakes them.
import { describe, expect, it, vi } from "vitest";
import { packOn } from "../../src/lib/packPhoto";
import { readBuy, removeThing, saveBought, saveCount, saveThing, shoppingLine, shoppingOf, shoppingText, typed, type BuyRead } from "../../src/lib/shopping";
import { askByVoice, canHear } from "../../src/lib/voice";

const NOW = "2026-10-27T15:30:00.000Z", weeks = ["2026-09-30", "2026-10-07", "2026-10-14", "2026-10-21"];
const BUY = (o: Partial<BuyRead> = {}): BuyRead => ({ now: NOW, day: "2026-10-28", orders: Object.fromEntries(weeks.map((d) => [`${d}T13`, 10])), dishes: { d1: Object.fromEntries(weeks.map((d) => [`${d}T13`, 10])) }, special: [], sold: [], buys: [], shops: ["Sharma Kirana"],
  recipes: [{ dishId: "d1", makesPortions: 10, item: "rice", amount: 1, unit: "kg" }], items: [{ item: "Rice", unit: "kg", pack: 1, vendor: "Sharma Kirana" }], counts: [{ kitchenId: "k", item: "Rice", amount: 1, unit: "kg", countedAt: "2026-10-27T14:00:00Z" }], ...o });

describe("tomorrow's shopping", () => {
  it("is what tomorrow's dishes need, less what is in the store, in whole packs", () => {
    expect(shoppingOf(BUY(), "k")).toEqual({ day: "2026-10-28", orders: 10, shops: [{ shop: "Sharma Kirana", lines: [{ item: "Rice", amount: "2 kg", big: 2, paid: null }] }], count: [], open: [] });   // 1 kg a day, two days and a fifth more is 2.4 kg, 1 kg is there: 1.4, so two packs
    expect(shoppingOf(BUY({ counts: [{ kitchenId: "k", item: "Rice", amount: 3, unit: "kg", countedAt: "2026-10-27T14:00:00Z" }] }), "k")).toMatchObject({ shops: [], count: [], open: [] });
  });
  it("takes off what was cooked since the count", () => { expect(shoppingOf(BUY({ counts: [{ kitchenId: "k", item: "Rice", amount: 3, unit: "kg", countedAt: "2026-10-27T07:00:00Z" }], sold: [{ dish: "d1", at: "2026-10-27T08:00:00Z", n: 20 }] }), "k")?.shops[0].lines).toMatchObject([{ item: "Rice", amount: "2 kg" }]); });
  it("guesses nothing for what was not counted lately, and says so", () => { expect(shoppingOf(BUY({ counts: [{ kitchenId: "k", item: "Rice", amount: 1, unit: "kg", countedAt: "2026-10-20T14:00:00Z" }] }), "k")).toMatchObject({ shops: [], count: ["Rice"] }); });
  it("without every recipe the buys of the last week speak; without a usual shop the cheapest one is named", () => {
    const buys = Array.from({ length: 7 }, (_, i) => ({ kitchenId: "k", vendor: i % 2 ? "Dear" : "Cheap", item: "rice", amount: 2, unit: "kg", paidPaise: i % 2 ? 30000 : 20000, boughtAt: `2026-10-${26 - i}T05:00:00Z` }));
    expect(shoppingOf(BUY({ recipes: [], buys, items: [{ item: "Rice", unit: "kg", pack: 1, vendor: null }] }), "k")?.shops).toMatchObject([{ shop: "Cheap", lines: [{ item: "Rice", amount: "4 kg" }] }]);
  });
  it("sleeps when the server has nothing, and is shared as plain lines", async () => {
    expect(await readBuy({ rpc: async () => ({ data: null, error: null }) } as never, "k")).toBeNull();
    expect(shoppingText(shoppingOf(BUY(), "k")!, "Shopping for Wednesday")).toBe("Shopping for Wednesday\n\nSharma Kirana\nRice: 2 kg");
  });
  const RICE = { item: "Rice", unit: "kg", pack: 1, vendor: "Sharma Kirana" }, got = (amount: number, boughtAt: string, paidPaise = 39000) => ({ kitchenId: "k", vendor: "Sharma Kirana", item: "Rice", amount, unit: "kg", paidPaise, boughtAt });
  it("what was bought today has a tick and what was paid; if it was too little, the rest still stands there", () => {
    expect(shoppingOf(BUY({ buys: [got(6, "2026-10-27T15:00:00Z")] }), "k")?.shops[0].lines).toEqual([{ item: "Rice", amount: null, big: null, paid: "₹390" }]);
    const some = shoppingOf(BUY({ buys: [got(1, "2026-10-27T15:00:00Z")] }), "k")!;
    expect(some.shops[0].lines).toEqual([{ item: "Rice", amount: "1 kg", big: 1, paid: "₹390" }]);
    expect(shoppingOf(BUY({ buys: [got(6, "2026-10-26T15:00:00Z")] }), "k")?.shops[0].lines[0].paid).toBeNull();
    expect(shoppingText(shoppingOf(BUY({ buys: [got(6, "2026-10-27T15:00:00Z")] }), "k")!, "T")).toBe("T");
  });
  it("without a recipe and without enough buys nothing is guessed: the kitchen says how much", () => {
    expect(shoppingOf(BUY({ recipes: [], items: [RICE] }), "k")).toMatchObject({ shops: [], open: [{ item: "Rice", left: "1 kg in the store" }] });
    expect(shoppingOf(BUY({ recipes: [], items: [RICE], buys: [got(6, "2026-10-24T05:00:00Z")], counts: [{ kitchenId: "k", item: "rice", amount: 0, unit: "kg", countedAt: "2026-10-27T14:00:00Z" }] }), "k")?.open).toEqual([{ item: "Rice", left: "Nothing in the store" }]);
  });
  it("the row on Today says the next step", () => {
    const line = (o: Partial<BuyRead>) => shoppingLine(shoppingOf(BUY(o), "k"));
    expect([line({ items: [] }), line({ counts: [] }), line({}), line({ recipes: [] }), line({ buys: [got(6, "2026-10-27T15:00:00Z")] })]).toEqual(["Write down what you buy, once", "Count the store first", "1 thing to buy", "Say what you buy, it learns from it", "Nothing more to buy"]);
  });
  it("reads an amount as it is typed", () => { expect(["2", "0.5", "0,5", ".5", "2.", "", "1.2.3", "-1", "abc"].map(typed)).toEqual([2, 0.5, 0.5, 0.5, 2, null, null, null, null]); });
  it("sends only what makes sense, in kilos, litres or pieces, and says what is wrong", async () => {
    const rpc = vi.fn(async () => ({ data: { ok: true }, error: null })), c = { rpc } as never, T = { item: "Rice", unit: "kg", pack: "1", shop: "A" };
    expect([await saveThing(c, "k", { ...T, item: " " }), await saveThing(c, "k", { ...T, pack: "0" }), await saveThing(c, "k", { ...T, unit: "pc", pack: "1.5" }), await saveThing(c, "k", { ...T, shop: "" })]).toEqual(["Write what it is.", "How much is one pack?", "How much is one pack?", "Write the name of the shop."]);
    expect([await saveBought(c, "k", RICE, { amount: "", paid: "1", shop: "A" }), await saveBought(c, "k", RICE, { amount: "1", paid: "", shop: "A" }), await saveCount(c, "k", [RICE], { Rice: "1.2.3" })]).toEqual(["How much did you buy?", "What did you pay?", "Look at Rice again."]);
    expect(rpc).not.toHaveBeenCalled();
    expect([await saveCount(c, "k", [RICE, { ...RICE, item: "Curd", unit: "g" }, { ...RICE, item: "Oil", unit: "ml" }], { Rice: "2", Oil: "0,5" }), await saveBought(c, "k", RICE, { amount: "6", paid: "390.50", shop: "A" }), await removeThing(c, "k", "Rice")]).toEqual([null, null, null]);
    expect(rpc.mock.calls.map((x) => (x as unknown[])[1])).toEqual([{ p_kitchen: "k", p_rows: [{ item: "Rice", amount: 2, unit: "kg" }, { item: "Curd", amount: 0, unit: "kg" }, { item: "Oil", amount: 0.5, unit: "l" }] }, { p_kitchen: "k", p_item: "Rice", p_amount: 6, p_unit: "kg", p_paid_paise: 39050, p_shop: "A" }, { p_kitchen: "k", p_item: "Rice" }]);
    expect(await removeThing({ rpc: async () => ({ data: { ok: false, error: "gone" }, error: null }) } as never, "k", "x")).toBe("It is not on the list any more.");
    expect(await removeThing({ rpc: async () => { throw new Error("no internet"); } } as never, "k", "x")).toBe("Could not save. Try again.");
  });
});
describe("asking by voice", () => {
  const menu = [{ dishId: "d1", name: "Rajma chawal" }], pots = [{ dishId: "d1", dishName: "Rajma chawal", portions: 12, startBy: "2026-10-27T15:45:00.000Z" }], ear = (words: string) => async () => words;
  it("wakes only where the phone says it can hear", async () => { expect([await canHear(async () => "alerts=1,hear=1"), await canHear(async () => "alerts=1"), await canHear(async () => null), await canHear(async () => "hear=0")]).toEqual([true, false, false, false]); });
  it("answers the next pot and what is left to cook, and says tap when it did not understand", async () => {
    const said = async (w: string, cooked = {}) => (await askByVoice(menu, pots, cooked, null, ear(w), NOW)).answer.text;
    expect([await said("agla batch?"), await said("rajma chawal kitna baaki", { d1: 5 }), await said("hello"), await said("")]).toEqual(["21:15 tak Rajma chawal ke 12 plate shuru karo", "Rajma chawal: 7 plate baaki", "Samajh nahi aaya, tap karo", "Samajh nahi aaya, tap karo"]);
  });
});
it("the photo step stays asleep on every answer but a plain yes", async () => { const on = (data: unknown, error: unknown = null) => packOn({ rpc: vi.fn(async () => ({ data, error })) } as never, "k"); expect([await on(true), await on(null), await on("yes"), await on(true, {})]).toEqual([true, false, false, false]); });
