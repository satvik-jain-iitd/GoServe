// Story #619 layer b: a sold-out dish gets one alternative chosen by the server, and a swap earns a discount (a percent of the new item, set by the admin).
// The pick rule is one deterministic rule: same kitchen, same veg flag, available now, nearest price, tie = lowest id; none = null. No network.
import { assertEquals } from "jsr:@std/assert@1";
import { type Ask, askQuote, DEFAULT_RULES, nothingToPay, pickAlternative, quote, type Catalog, type MenuRow, type Rules } from "./quote.ts";

const row = (id: string, price_paise: number, o: Partial<MenuRow> = {}): MenuRow => ({ id, name: id.toUpperCase(), price_paise, veg: true, available: true, ...o });
const MENU: MenuRow[] = [row("paneer", 26000, { available: false }), row("dal", 22000), row("kofta", 24000, { veg: true }), row("chicken", 25500, { veg: false }), row("roti", 2000)];
const catalog: Catalog = { dishes: { paneer: { id: "paneer", name: "PANEER", price_paise: 26000, available: false, veg: true }, dal: { id: "dal", name: "DAL", price_paise: 22000, available: true, veg: true } }, options: {} };
const ask = (lines: { menu_item_id: string; qty: number; swap?: boolean }[], over: { menu?: MenuRow[]; swap_pct?: number } = {}) =>
  quote({ lines: lines.map((l) => ({ option_ids: [], ...l })), first_order: false, menu: over.menu ?? MENU, swap_pct: over.swap_pct ?? 10 }, catalog, DEFAULT_RULES, null, () => ({ ok: true }));

Deno.test("pick: same veg flag, available, nearest price", () => {
  const alt = pickAlternative({ id: "paneer", price_paise: 26000, veg: true }, MENU, 10);
  assertEquals(alt, { menu_item_id: "kofta", name: "KOFTA", price_paise: 24000, discount_paise: 2400 });   // 24000 is nearer than 22000; the non-veg 25500 is out
});

Deno.test("pick: a tie goes to the lowest id", () => {
  const menu = [row("x", 20000, { veg: true }), row("a", 20000), row("b", 30000)];
  assertEquals(pickAlternative({ id: "gone", price_paise: 25000, veg: true }, menu, 10)?.menu_item_id, "a");
});

Deno.test("pick: nothing available with the same veg flag gives null", () => {
  assertEquals(pickAlternative({ id: "paneer", price_paise: 26000, veg: true }, [row("chicken", 25500, { veg: false }), row("dal", 22000, { available: false })], 10), null);
});

Deno.test("a sold-out line without a swap is refused and carries the alternative", () => {
  const r = ask([{ menu_item_id: "paneer", qty: 1 }]);
  assertEquals(r.ok, false);
  assertEquals(!r.ok && [r.error, r.alternative], ["dish_sold_out", { menu_item_id: "kofta", name: "KOFTA", price_paise: 24000, discount_paise: 2400 }]);
});

Deno.test("a swap takes the server's pick at the same quantity, with the discount on the new item", () => {
  const r = ask([{ menu_item_id: "paneer", qty: 2, swap: true }]);
  assertEquals(r.ok && [r.lines.map((l) => [l.menu_item_id, l.qty, l.line_paise]), r.item_total_paise, r.swap_discount_paise, r.discount_paise, r.to_pay_paise],
    [[["kofta", 2, 48000]], 48000, 4800, 4800, 43200]);
  assertEquals(r.ok && r.effective, [{ menu_item_id: "kofta", qty: 2, option_ids: [] }]);
});

Deno.test("no discount, no error: the dish is on sale, so the swap flag does nothing", () => {
  const r = ask([{ menu_item_id: "dal", qty: 1, swap: true }]);
  assertEquals(r.ok && [r.lines[0].menu_item_id, r.discount_paise, r.swap_discount_paise ?? 0], ["dal", 0, 0]);
});

Deno.test("no alternative: a swap is refused as sold out, with alternative null", () => {
  const r = ask([{ menu_item_id: "paneer", qty: 1, swap: true }], { menu: [row("paneer", 26000, { available: false }), row("chicken", 25500, { veg: false })] });
  assertEquals(!r.ok && [r.error, r.alternative], ["dish_sold_out", null]);
});

Deno.test("one swap per sold-out dish: the same sold-out dish twice is refused", () => {
  const r = ask([{ menu_item_id: "paneer", qty: 1, swap: true }, { menu_item_id: "paneer", qty: 1, swap: true }]);
  assertEquals(!r.ok && r.error, "dish_sold_out");
});

Deno.test("the percent is the admin's: 0 gives no discount, and it never goes over 50", () => {
  const zero = ask([{ menu_item_id: "paneer", qty: 1, swap: true }], { swap_pct: 0 });
  assertEquals(zero.ok && [zero.discount_paise, zero.to_pay_paise], [0, 24000]);
  const big = ask([{ menu_item_id: "paneer", qty: 1, swap: true }], { swap_pct: 90 });
  assertEquals(big.ok && big.swap_discount_paise, 12000);   // 90 is cut to 50
});

// CR-0101 (24 Dec 2026): the bill asks about every sold-out dish, one at a time, on the bill itself. One answer of the server names them all, with what the bill comes to after either answer.
const FIVE: MenuRow[] = [row("thali", 12500), row("rajma", 11000, { available: false }), row("chhole", 11000), row("kadhi", 10000, { available: false }), row("khichdi", 9000)];
const five: Catalog = { dishes: Object.fromEntries(FIVE.map((d) => [d.id, d])), options: {} };
type L = { menu_item_id: string; qty: number; swap?: boolean; out?: boolean };
const asked = (lines: L[], over: { menu?: MenuRow[]; rules?: Rules } = {}) => {
  const menu = over.menu ?? FIVE, all: Catalog = { options: {}, dishes: Object.fromEntries(menu.map((d) => [d.id, d])) }, rules = over.rules ?? DEFAULT_RULES, fine = () => ({ ok: true as const });
  const input = { lines: lines.map((l) => ({ option_ids: [], ...l })), first_order: false, menu, swap_pct: 10 };
  const price = (ls: Ask[], forSale: boolean) => Promise.resolve(quote({ ...input, lines: ls }, forSale ? { ...all, dishes: Object.fromEntries(menu.map((d) => [d.id, { ...d, available: true }])) } : all, rules, null, fine));
  return askQuote(input, all, fine, price, nothingToPay(rules));
};
const TWO: L[] = [{ menu_item_id: "thali", qty: 1 }, { menu_item_id: "rajma", qty: 2 }, { menu_item_id: "kadhi", qty: 1 }];
const short = (r: Awaited<ReturnType<typeof asked>>) => r.ok && r.sold_out.map((s) => [s.menu_item_id, s.qty, s.answer, s.alternative?.menu_item_id ?? null, s.to_pay_with_paise]);

Deno.test("two dishes are sold out: both are named at once, the bill is the rest, and each says what a swap would make of it", async () => {
  const r = await asked(TWO);
  assertEquals(r.ok && [r.to_pay_paise, r.was_to_pay_paise], [12500, 44500]);
  assertEquals(short(r), [["rajma", 2, null, "chhole", 32300], ["kadhi", 1, null, "khichdi", 20600]]);
});

Deno.test("the total above an answer is the total of the bill after it", async () => {
  const first = await asked(TWO), one = await asked([TWO[0], { ...TWO[1], swap: true }, TWO[2]]);
  assertEquals(one.ok && first.ok && one.to_pay_paise, first.ok && first.sold_out[0].to_pay_with_paise);
  assertEquals(short(one), [["rajma", 2, "swap", "chhole", 32300], ["kadhi", 1, null, "khichdi", 40400]]);
  const both = await asked([TWO[0], { ...TWO[1], swap: true }, { ...TWO[2], out: true }]);
  assertEquals(both.ok && [both.to_pay_paise, both.was_to_pay_paise, both.lines.map((l) => l.menu_item_id)], [32300, 44500, ["thali", "chhole"]]);
  assertEquals(short(both), [["rajma", 2, "swap", "chhole", 32300], ["kadhi", 1, "out", "khichdi", 40400]]);   // Change on kadhi would again say 404
});

Deno.test("no dish is suggested twice, and none that is on the bill already, as long as there is another; the first answer does not change what the second is offered", async () => {
  const menu = [row("thali", 12500), row("rajma", 11000, { available: false }), row("chhole", 11000), row("kadhi", 11000, { available: false }), row("poha", 3000)];
  const pick = async (ls: L[]) => { const r = await asked(ls, { menu }); return r.ok && r.sold_out.map((s) => s.alternative?.menu_item_id); };
  assertEquals(await pick(TWO), ["chhole", "poha"]);
  assertEquals(await pick([TWO[0], { ...TWO[1], out: true }, TWO[2]]), ["chhole", "poha"]);
  assertEquals(await pick([{ menu_item_id: "chhole", qty: 1 }, TWO[1]]), ["thali"]);
  assertEquals(await pick([{ menu_item_id: "chhole", qty: 1 }, { menu_item_id: "thali", qty: 1 }, { menu_item_id: "poha", qty: 1 }, TWO[1]]), ["chhole"]);   // everything veg is on the bill: the nearest one again
});

Deno.test("nothing on the menu is like it: no suggestion, and no total for it", async () => {
  const r = await asked([TWO[0], TWO[2]], { menu: [row("thali", 12500, { veg: false }), row("kadhi", 10000, { available: false })] });
  assertEquals(short(r), [["kadhi", 1, null, null, null]]);
});

Deno.test("every dish is out: the bill is zero, with no fee on an empty bill", async () => {
  const r = await asked([{ menu_item_id: "rajma", qty: 1 }], { rules: { ...DEFAULT_RULES, delivery_fee_paise: 2000 } });
  assertEquals(r.ok && [r.to_pay_paise, r.fees.total_paise, r.lines.length, r.was_to_pay_paise, r.sold_out[0].to_pay_with_paise], [0, 0, 0, 13000, 11900]);
});

Deno.test("a dish the customer took out stays out when it is back on the menu; nothing that is on sale is asked about", async () => {
  const r = await asked([{ menu_item_id: "thali", qty: 1 }, { menu_item_id: "chhole", qty: 1, out: true }]);
  assertEquals(r.ok && [r.to_pay_paise, r.sold_out], [12500, [{ menu_item_id: "chhole", name: "CHHOLE", qty: 1, line_paise: 11000, back: true, answer: "out", alternative: null, to_pay_with_paise: null }]]);
  const none = await asked([{ menu_item_id: "thali", qty: 1 }]);
  assertEquals(none.ok && [none.sold_out, none.was_to_pay_paise], [[], 12500]);
});

Deno.test("a wrong count or a dish that is not on the menu is still refused", async () => {
  assertEquals((await asked([{ menu_item_id: "thali", qty: 0 }]) as { error?: string }).error, "invalid_quantity");
  assertEquals((await asked([{ menu_item_id: "nope", qty: 1 }]) as { error?: string }).error, "unknown_dish");
});

Deno.test("the order itself: a dish taken out is left out, one nobody answered is still refused", () => {
  const go = (ls: L[]) => quote({ lines: ls.map((l) => ({ option_ids: [], ...l })), first_order: false, menu: FIVE, swap_pct: 10 }, five, DEFAULT_RULES, null, () => ({ ok: true }));
  const ok = go([TWO[0], { ...TWO[1], swap: true }, { ...TWO[2], out: true }]);
  assertEquals(ok.ok && [ok.to_pay_paise, ok.effective?.map((l) => l.menu_item_id)], [32300, ["thali", "chhole"]]);
  assertEquals((go([TWO[0], TWO[1], { ...TWO[2], out: true }]) as { error?: string }).error, "dish_sold_out");
  assertEquals((go([{ ...TWO[1], out: true }]) as { error?: string }).error, "empty_order");
});
