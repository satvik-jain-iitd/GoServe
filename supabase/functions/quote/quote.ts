// Story #345: the only bill math. Pure: lines + the catalog + the rules + one coupon in, a quote out. Every app shows this number and nothing else.
// Money is whole paise. The default rules add nothing (no fee, no tax), which is what the PWA bill does today: the menu price is the price on the bill.
export type Rules = {
  delivery_fee_paise: number; free_delivery_above_paise: number;   // above 0: delivery is free once the food costs more than this
  packaging_paise: number; tax_pct: number; tax_mode: "inclusive" | "exclusive";
};
export const DEFAULT_RULES: Rules = { delivery_fee_paise: 0, free_delivery_above_paise: 0, packaging_paise: 0, tax_pct: 0, tax_mode: "inclusive" };
// Story 1755: the delivery fee is the admin's settings row `delivery_fee` {"amount_paise": N}, the same for every basket (no free-above rule).
// `rows` is what PostgREST answered for that row. No row: 0. A value the migration would refuse (or no list at all): an error, never a free delivery.
export const feeRules = (rules: Rules, rows: unknown): Rules => {
  if (!Array.isArray(rows)) throw new Error("fee unreadable");
  const paise = rows.length ? (rows[0] as { value?: { amount_paise?: unknown } } | null)?.value?.amount_paise : 0;
  if (typeof paise !== "number" || !Number.isInteger(paise) || paise < 0 || paise > 20000 || paise % 100 !== 0) throw new Error("fee unreadable");
  return { ...rules, delivery_fee_paise: paise, free_delivery_above_paise: 0 };
};
export type Coupon = { code: string; title: string; kind: "flat" | "percent"; amount_paise: number; percent: number; cap_paise: number; min_order_paise: number; first_order_only: boolean };
export type Catalog = { dishes: Record<string, { id: string; name: string; price_paise: number; available: boolean; veg?: boolean | null }>; options: Record<string, { id: string; name: string; price_paise: number }> };
// Story #619 layer b: a sold-out line with swap true is replaced by the server's one pick, at the same quantity, with the swap discount on the new item.
export type MenuRow = { id: string; name: string; price_paise: number; veg?: boolean | null; available: boolean };
export type Alternative = { menu_item_id: string; name: string; price_paise: number; discount_paise: number };
// CR-0101 (24 Dec 2026): out = the customer took a sold-out dish off the bill. It stays in the question, so the bill can still show it struck, and it is never priced or ordered.
export type Ask = { menu_item_id: string; qty: number; option_ids: string[]; swap?: boolean; out?: boolean };
export type Input = { lines: Ask[]; first_order: boolean; menu?: MenuRow[]; swap_pct?: number };
export type Validate = (menuItemId: string, optionIds: string[]) => { ok: true } | { ok: false; error: string; message: string };
export type Quote = {
  ok: true;
  lines: { menu_item_id: string; name: string; qty: number; unit_paise: number; extras_paise: number; line_paise: number; options: string[] }[];
  item_total_paise: number; fees: { delivery_paise: number; packaging_paise: number; total_paise: number }; discount_paise: number;
  coupon: { code: string; title: string } | null; tax_paise: number; tax_mode: Rules["tax_mode"]; to_pay_paise: number; saved_paise: number;
  // only when a swap happened: the part of discount_paise that is the swap discount, what was swapped, and the lines to order (the sold-out line is gone; there too when a dish was only taken out)
  swap_discount_paise?: number; swaps?: { from: string; to: string; discount_paise: number }[]; effective?: { menu_item_id: string; qty: number; option_ids: string[] }[];
};
export type Refusal = { ok: false; error: string; message: string; alternative?: Alternative | null };

export const MAX_QTY = 20;
const refuse = (error: string, message: string): Refusal => ({ ok: false, error, message });
const rupees = (paise: number) => `Rs ${paise / 100}`;
const halfUp = (num: number, den: number) => Math.floor((2 * num + den) / (2 * den));   // integer division, half up

export const MAX_SWAP_PCT = 50;
export const DEFAULT_SWAP_PCT = 10;
const clampPct = (n: number) => Math.min(MAX_SWAP_PCT, Math.max(0, Math.floor(Number.isFinite(n) ? n : DEFAULT_SWAP_PCT)));

/** The one rule: same veg flag, available now, nearest price to the sold-out dish, a tie goes to the lowest id. None gives null. `but`: dishes that may not be picked. */
export function pickAlternative(soldOut: { id: string; price_paise: number; veg?: boolean | null }, menu: MenuRow[], pct: number, but: (id: string) => boolean = () => false): Alternative | null {
  const near = (m: MenuRow) => Math.abs(m.price_paise - soldOut.price_paise);
  const m = menu.filter((x) => x.available && x.id !== soldOut.id && (x.veg ?? null) === (soldOut.veg ?? null) && !but(x.id)).sort((a, b) => near(a) - near(b) || (a.id < b.id ? -1 : 1))[0];
  return m ? { menu_item_id: m.id, name: m.name, price_paise: m.price_paise, discount_paise: halfUp(m.price_paise * clampPct(pct), 100) } : null;
}
/** The pick for every sold-out dish of a bill, in the bill's order. None twice, and none that stands on the bill already, as long as there is another. It never looks at what the customer
    answered, so an answer to the first dish does not change what the second is offered. usable: false for a dish that needs a choice of add-ons; it cannot be swapped in blind. */
export function picksFor(lines: Ask[], dishes: Catalog["dishes"], menu: MenuRow[], pct: number, usable: (id: string) => boolean): Record<string, Alternative | null> {
  const here = new Set(lines.map((l) => l.menu_item_id)), given = new Set<string>(), out: Record<string, Alternative | null> = {};
  for (const l of lines) {
    const d = dishes[l.menu_item_id];
    if (!d || d.available || d.id in out) continue;
    const not = (...sets: Set<string>[]) => (id: string) => !usable(id) || sets.some((s) => s.has(id));
    const alt = pickAlternative(d, menu, pct, not(here, given)) ?? pickAlternative(d, menu, pct, not(given)) ?? pickAlternative(d, menu, pct, not());
    out[d.id] = alt;
    if (alt) given.add(alt.menu_item_id);
  }
  return out;
}

export function quote(input: Input, catalog: Catalog, rules: Rules, coupon: Coupon | null, validate: Validate): Quote | Refusal {
  const asked = input.lines.filter((l) => !l.out);
  if (asked.length === 0) return refuse("empty_order", "Add a dish first.");
  const picks = picksFor(input.lines, catalog.dishes, input.menu ?? [], input.swap_pct ?? DEFAULT_SWAP_PCT, (id) => validate(id, []).ok);
  const lines: Quote["lines"] = [];
  const effective: NonNullable<Quote["effective"]> = [];
  const swaps: NonNullable<Quote["swaps"]> = [];
  let swapDiscount = 0;
  for (const l of asked) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) return refuse("invalid_quantity", `Pick 1 to ${MAX_QTY} of a dish.`);
    const dish = catalog.dishes[l.menu_item_id];
    if (!dish) return refuse("unknown_dish", "This dish is not on the menu.");
    if (!dish.available) {
      const alt = picks[dish.id];
      if (!l.swap || !alt || swaps.some((s) => s.from === dish.id)) return { ...refuse("dish_sold_out", `${dish.name} is sold out.`), alternative: alt };
      lines.push({ menu_item_id: alt.menu_item_id, name: alt.name, qty: l.qty, unit_paise: alt.price_paise, extras_paise: 0, line_paise: alt.price_paise * l.qty, options: [] });
      effective.push({ menu_item_id: alt.menu_item_id, qty: l.qty, option_ids: [] });
      swaps.push({ from: dish.id, to: alt.menu_item_id, discount_paise: alt.discount_paise * l.qty });
      swapDiscount += alt.discount_paise * l.qty;
      continue;
    }
    const picked = validate(l.menu_item_id, l.option_ids);
    if (!picked.ok) return refuse(picked.error, picked.message);
    const opts = l.option_ids.map((id) => catalog.options[id]);
    const extras = opts.reduce((n, o) => n + o.price_paise, 0);
    lines.push({ menu_item_id: dish.id, name: dish.name, qty: l.qty, unit_paise: dish.price_paise, extras_paise: extras, line_paise: (dish.price_paise + extras) * l.qty, options: opts.map((o) => o.name) });
    effective.push({ menu_item_id: l.menu_item_id, qty: l.qty, option_ids: l.option_ids });
  }
  const item_total = lines.reduce((n, l) => n + l.line_paise, 0);

  const waived = rules.free_delivery_above_paise > 0 && item_total > rules.free_delivery_above_paise;
  const delivery = waived ? 0 : rules.delivery_fee_paise;
  const fees = { delivery_paise: delivery, packaging_paise: rules.packaging_paise, total_paise: delivery + rules.packaging_paise };

  let discount = 0;
  if (coupon) {
    if (item_total < coupon.min_order_paise) return refuse("coupon_minimum", `${coupon.code} needs at least ${rupees(coupon.min_order_paise)} of food.`);
    if (coupon.first_order_only && !input.first_order) return refuse("coupon_first_order", `${coupon.code} is for a first order only.`);
    const raw = coupon.kind === "flat" ? coupon.amount_paise : Math.floor((item_total * coupon.percent) / 100);
    discount = Math.min(coupon.kind === "percent" && coupon.cap_paise > 0 ? Math.min(raw, coupon.cap_paise) : raw, item_total);
  }

  discount = Math.min(discount + swapDiscount, item_total);
  const taxable = item_total + fees.total_paise - discount;
  const tax = rules.tax_pct === 0 ? 0 : rules.tax_mode === "exclusive" ? halfUp(taxable * rules.tax_pct, 100) : halfUp(taxable * rules.tax_pct, 100 + rules.tax_pct);
  const to_pay = taxable + (rules.tax_mode === "exclusive" ? tax : 0);
  const saved = discount + (waived ? rules.delivery_fee_paise : 0);
  return { ok: true, lines, item_total_paise: item_total, fees, discount_paise: discount, coupon: coupon ? { code: coupon.code, title: coupon.title } : null, tax_paise: tax, tax_mode: rules.tax_mode, to_pay_paise: to_pay, saved_paise: saved,
    ...(swaps.length ? { swap_discount_paise: swapDiscount, swaps } : {}), ...(swaps.length || asked.length < input.lines.length ? { effective } : {}) };
}

// CR-0101: the bill's own question. It is never refused because a dish is sold out: it prices what stands, names every sold-out dish at once, and says what the bill comes to if that dish is
// swapped in. What it comes to if the dish is taken out is the bill as it is: a dish nobody answered is not priced. was = the bill as the customer made it, with every dish at its own price.
export type SoldOut = { menu_item_id: string; name: string; qty: number; line_paise: number; back?: true; answer: "swap" | "out" | null; alternative: Alternative | null; to_pay_with_paise: number | null };   // back: taken out by the customer, and on sale again
export type Asked<Q extends Quote = Quote> = Q & { sold_out: SoldOut[]; was_to_pay_paise: number };
/** price: the whole price of these lines, with the best coupon and the gift; forSale true: as if every dish could be had. The same way for every total, so a total above an answer is the bill after it. */
export async function askQuote<Q extends Quote>(input: Input, catalog: Catalog, validate: Validate, price: (lines: Ask[], forSale: boolean) => Promise<Q | Refusal>, nothing: Q): Promise<Asked<Q> | Refusal> {
  const { dishes } = catalog, picks = picksFor(input.lines, dishes, input.menu ?? [], input.swap_pct ?? DEFAULT_SWAP_PCT, (id) => validate(id, []).ok);
  for (const l of input.lines) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) return refuse("invalid_quantity", `Pick 1 to ${MAX_QTY} of a dish.`);
    if (!dishes[l.menu_item_id]) return refuse("unknown_dish", "This dish is not on the menu.");
  }
  if (input.lines.length === 0) return refuse("empty_order", "Add a dish first.");
  const swapped = (l: Ask) => !!l.swap && !l.out && !!picks[l.menu_item_id];
  // one: the dish that is swapped in on top of the answers so far. What nobody answered is taken out, so the picks stay the ones of the whole bill.
  const bill = async (one?: string): Promise<Q | Refusal> => {
    const lines = input.lines.map((l) => (l.menu_item_id === one ? { ...l, out: false, swap: true } : !l.out && !dishes[l.menu_item_id].available && !swapped(l) ? { ...l, out: true } : l));
    return lines.every((l) => l.out) ? nothing : await price(lines, false);
  };
  const now = await bill();
  if (!now.ok) return now;
  const asks = input.lines.filter((l) => l.out || !dishes[l.menu_item_id].available);
  const all = asks.length ? await price(input.lines.map(({ swap: _s, out: _o, ...l }) => l), true) : now;
  const sold_out = await Promise.all(asks.map(async (l): Promise<SoldOut> => {
    const d = dishes[l.menu_item_id], alt = d.available ? null : picks[d.id], then = alt ? await bill(d.id) : null;
    return { menu_item_id: d.id, name: d.name, qty: l.qty, line_paise: d.price_paise * l.qty, ...(d.available ? { back: true as const } : {}), answer: l.out ? "out" : swapped(l) ? "swap" : null, alternative: alt, to_pay_with_paise: then?.ok ? then.to_pay_paise : null };
  }));
  return { ...now, sold_out, was_to_pay_paise: all.ok ? all.to_pay_paise : now.to_pay_paise };
}
export const nothingToPay = (rules: Rules): Quote => ({ ok: true, lines: [], item_total_paise: 0, fees: { delivery_paise: 0, packaging_paise: 0, total_paise: 0 }, discount_paise: 0, coupon: null, tax_paise: 0, tax_mode: rules.tax_mode, to_pay_paise: 0, saved_paise: 0 });
