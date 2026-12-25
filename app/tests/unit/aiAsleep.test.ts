// CR-0147: the three parts that sleep in the web app, and what wakes them.
import { describe, expect, it, vi } from "vitest";
import { packOn } from "../../src/lib/packPhoto";
import { readBuy, shoppingOf, shoppingText, type BuyRead } from "../../src/lib/shopping";
import { askByVoice, canHear } from "../../src/lib/voice";

const NOW = "2026-10-27T15:30:00.000Z", weeks = ["2026-09-30", "2026-10-07", "2026-10-14", "2026-10-21"];
const BUY = (o: Partial<BuyRead> = {}): BuyRead => ({ now: NOW, day: "2026-10-28", orders: Object.fromEntries(weeks.map((d) => [`${d}T13`, 10])), dishes: { d1: Object.fromEntries(weeks.map((d) => [`${d}T13`, 10])) }, special: [], sold: [], buys: [],
  recipes: [{ dishId: "d1", makesPortions: 10, item: "rice", amount: 1, unit: "kg" }], items: [{ item: "Rice", unit: "kg", pack: 1, vendor: "Sharma Kirana" }], counts: [{ kitchenId: "k", item: "Rice", amount: 1, unit: "kg", countedAt: "2026-10-27T14:00:00Z" }], ...o });

describe("tomorrow's shopping", () => {
  it("is what tomorrow's dishes need, less what is in the store, in whole packs", () => {
    expect(shoppingOf(BUY(), "k")).toEqual({ day: "2026-10-28", orders: 10, shops: [{ shop: "Sharma Kirana", lines: [{ item: "Rice", amount: "2 kg" }] }], count: [] });   // 1 kg a day, two days and a fifth more is 2.4 kg, 1 kg is there: 1.4, so two packs
    expect(shoppingOf(BUY({ counts: [{ kitchenId: "k", item: "Rice", amount: 3, unit: "kg", countedAt: "2026-10-27T14:00:00Z" }] }), "k")).toBeNull();
  });
  it("takes off what was cooked since the count", () => { expect(shoppingOf(BUY({ counts: [{ kitchenId: "k", item: "Rice", amount: 3, unit: "kg", countedAt: "2026-10-27T07:00:00Z" }], sold: [{ dish: "d1", at: "2026-10-27T08:00:00Z", n: 20 }] }), "k")?.shops[0].lines).toEqual([{ item: "Rice", amount: "2 kg" }]); });
  it("guesses nothing for what was not counted lately, and says so", () => { expect(shoppingOf(BUY({ counts: [{ kitchenId: "k", item: "Rice", amount: 1, unit: "kg", countedAt: "2026-10-20T14:00:00Z" }] }), "k")).toMatchObject({ shops: [], count: ["Rice"] }); });
  it("without every recipe the buys of the last week speak; without a usual shop the cheapest one is named", () => {
    const buys = Array.from({ length: 7 }, (_, i) => ({ kitchenId: "k", vendor: i % 2 ? "Dear" : "Cheap", item: "rice", amount: 2, unit: "kg", paidPaise: i % 2 ? 30000 : 20000, boughtAt: `2026-10-${26 - i}T05:00:00Z` }));
    expect(shoppingOf(BUY({ recipes: [], buys, items: [{ item: "Rice", unit: "kg", pack: 1, vendor: null }] }), "k")?.shops).toEqual([{ shop: "Cheap", lines: [{ item: "Rice", amount: "4 kg" }] }]);
  });
  it("sleeps when the server has nothing, and is shared as plain lines", async () => {
    expect(await readBuy({ rpc: async () => ({ data: null, error: null }) } as never, "k")).toBeNull();
    expect(shoppingText(shoppingOf(BUY(), "k")!, "Shopping for Wednesday")).toBe("Shopping for Wednesday\n\nSharma Kirana\nRice: 2 kg");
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
