// CR-0101: the bill's rows, the question about a sold-out dish, and the bill right after an answer. The prices come from the server's own function, so the two can never tell different sums.
import { describe, expect, it } from "vitest";
import { answered, billOf, type Gone } from "../../src/lib/bill";
import type { Line } from "../../src/lib/cart";
import type { AskItem, Quote } from "../../src/lib/quote";
import { askQuote, DEFAULT_RULES, nothingToPay, quote as price, type Catalog } from "../../../supabase/functions/quote/quote.ts";

const MENU = [["thali", "Veg thali", 125], ["rajma", "Rajma chawal", 110, false], ["chhole", "Chhole chawal", 110], ["kadhi", "Kadhi chawal", 100, false], ["khichdi", "Khichdi", 90], ["poha", "Poha", 60]].map(([id, name, p, on]) => ({ id: id as string, name: name as string, price_paise: (p as number) * 100, available: on !== false, veg: true }));
const all: Catalog = { options: {}, dishes: Object.fromEntries(MENU.map((d) => [d.id, d])) }, forSale: Catalog = { ...all, dishes: Object.fromEntries(MENU.map((d) => [d.id, { ...d, available: true }])) };
const fine = () => ({ ok: true as const });
const server = async (items: AskItem[], fee = 2000): Promise<Quote> => {
  const rules = { ...DEFAULT_RULES, delivery_fee_paise: fee }, input = { lines: items.map((i) => ({ option_ids: [], ...i })), first_order: false, menu: MENU, swap_pct: 10 };
  const r = await askQuote(input, all, fine, async (lines, open) => price({ ...input, lines }, open ? forSale : all, rules, null, fine), nothingToPay(rules));
  if (!r.ok) throw new Error(r.error);
  return { ...r, offers: [] } as Quote;
};
const bag: AskItem[] = [{ menu_item_id: "thali", qty: 1 }, { menu_item_id: "rajma", qty: 2 }, { menu_item_id: "kadhi", qty: 1 }];
const lines = (items: AskItem[]): Line[] => items.map((i) => { const d = MENU.find((m) => m.id === i.menu_item_id)!; return { dish: { ...d, image_url: null, image_credit: null }, qty: i.qty, line_paise: d.price_paise * i.qty }; });
const flag = (i: AskItem, a: "swap" | "out" | null): AskItem => ({ menu_item_id: i.menu_item_id, qty: i.qty, ...(a === "swap" ? { swap: true } : a === "out" ? { out: true } : {}) });
const bill = (items: AskItem[], q: Quote, gone: Gone[] = []) => billOf(lines(items), q, gone, q.to_pay_paise);
const say = (b: ReturnType<typeof billOf>) => b.rows.map((r) => `${r.qty} ${r.name} ${r.state ?? r.paise / 100}${r.was ? ` (${r.was / 100})` : ""}`);

describe("the rows", () => {
  it("both sold-out dishes are struck at once; the first is asked about, the second waits", async () => {
    const q = await server(bag, 0), b = bill(bag, q);
    expect(say(b)).toEqual(["1 Veg thali 125", "2 Rajma chawal now", "1 Kadhi chawal wait"]);
    expect(b.asking).toMatchObject({ id: "rajma", name: "Rajma chawal", at: 1, of: 2, out_paise: 12500, with_paise: 32300, alternative: { name: "Chhole chawal" } });
    expect([b.was, b.stands]).toEqual([44500, 1]);
  });
  it("after a swap the new dish stands under the struck one, with its old price; the second is asked in the same place", async () => {
    const items = [bag[0], flag(bag[1], "swap"), bag[2]], b = bill(items, await server(items, 0));
    expect(say(b)).toEqual(["1 Veg thali 125", "2 Rajma chawal out", "2 Chhole chawal 198 (220)", "1 Kadhi chawal now"]);
    expect(b.asking).toMatchObject({ id: "kadhi", at: 2, of: 2, out_paise: 32300, with_paise: 40400 });
    expect(b.stands).toBe(3);
  });
  it("after the last answer nobody asks; the old total stays beside the new one, and each struck row can be asked again", async () => {
    const items = [bag[0], flag(bag[1], "swap"), flag(bag[2], "out")], b = bill(items, await server(items, 0));
    expect(say(b)).toEqual(["1 Veg thali 125", "2 Rajma chawal out", "2 Chhole chawal 198 (220)", "1 Kadhi chawal out"]);
    expect([b.asking, b.was, b.rows.filter((r) => r.ask).map((r) => r.ask)]).toEqual([null, 44500, ["rajma", "kadhi"]]);
  });
  it("a dish the kitchen of a new address does not make is asked the same way, after the sold-out ones; there is nothing to swap it for", async () => {
    const q = await server([bag[0], bag[1]], 0), gone: Gone[] = [{ id: "old", name: "Dal Makhani", qty: 1 }];
    const first = bill([bag[0], bag[1]], q, gone), then = bill([bag[0]], await server([bag[0]], 0), gone);
    expect([first.asking?.id, first.asking?.of, say(first)[2]]).toEqual(["rajma", 2, "1 Dal Makhani wait"]);
    expect(then.asking).toEqual({ id: "old", name: "Dal Makhani", gone: true, at: 1, of: 1, alternative: null, out_paise: 12500, with_paise: null });
    expect(then.rows[1]).toMatchObject({ state: "now", why: "Not made here" });
    expect(bill([bag[0]], await server([bag[0]], 0), [{ ...gone[0], out: true }])).toMatchObject({ asking: null, was: null, rows: [{}, { state: "out", ask: "old" }] });
  });
  it("no answer of the server yet: the rows are the bag, and nothing is asked", () => {
    expect(billOf(lines(bag), null, [], 0)).toMatchObject({ asking: null, was: null, stands: 4 });
  });
  it("a dish that was taken out and is on sale again stays out until the customer asks for it", async () => {
    const items = [bag[0], { menu_item_id: "chhole", qty: 1, out: true }], b = bill(items, await server(items, 0));
    expect([say(b), b.asking, b.was, b.stands]).toEqual([["1 Veg thali 125", "1 Chhole chawal out"], null, null, 1]);
  });
});

describe("the bill right after an answer, before the server has priced it", () => {
  const ANSWERS = [null, "swap", "out"] as const;
  it("is what the server then says, for every answer after every other, with a delivery fee and with an empty bill in between", async () => {
    for (const base of [bag, bag.slice(1)]) for (const a of ANSWERS) for (const b of ANSWERS) for (const c of ANSWERS) for (const d of ANSWERS) {
      const two = (x: typeof a, y: typeof a) => base.map((i) => (i.menu_item_id === "rajma" ? flag(i, x) : i.menu_item_id === "kadhi" ? flag(i, y) : i));
      const guess = answered(await server(two(a, b)), two(c, d)), real = await server(two(c, d)), name = `${base.length}: ${a},${b} → ${c},${d}`;
      expect([name, guess.to_pay_paise, guess.fees.total_paise]).toEqual([name, real.to_pay_paise, real.fees.total_paise]);
      expect([name, guess.sold_out!.map((s) => [s.answer, s.to_pay_with_paise])]).toEqual([name, real.sold_out!.map((s) => [s.answer, s.to_pay_with_paise])]);
      expect([name, guess.lines!.map((l) => l.menu_item_id).sort()]).toEqual([name, real.lines!.map((l) => l.menu_item_id).sort()]);
    }
  });
  it("with nothing to swap for, only taking out changes the bill", async () => {
    const only = [{ menu_item_id: "thali", qty: 1 }, { menu_item_id: "rajma", qty: 1 }], q = await server(only), none = { ...q, sold_out: q.sold_out!.map((s) => ({ ...s, alternative: null, to_pay_with_paise: null })) };
    expect(answered(none, [only[0], { ...only[1], swap: true }])).toEqual(none);
    expect(answered(none, [only[0], { ...only[1], out: true }])).toMatchObject({ to_pay_paise: q.to_pay_paise, sold_out: [{ answer: "out", to_pay_with_paise: null }] });
  });
});
