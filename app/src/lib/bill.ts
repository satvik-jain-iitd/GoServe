// CR-0101 (24 Dec 2026), the bill's own rows. A dish that is sold out, or that the kitchen of a new address does not make, stays on the bill, struck, until the customer has answered:
// take it out, or swap it in. One is asked about at a time, in the order of the bill; the bill stays in sight. The server prices; this file only puts its answer in rows.
import type { Line } from "./cart";
import type { Alternative, Answer, AskItem, Quote, SoldOut } from "./quote";

export type Gone = { id: string; name: string; qty: number; out?: true };   // not made by the kitchen of this address; out: the customer took it out
export type Row = { key: string; qty: number; name: string; paise: number; was?: number; state?: "now" | "wait" | "out"; why?: "Sold out" | "Not made here"; ask?: string };   // ask: the dish that Change asks about again
export type Asking = { id: string; name: string; gone: boolean; at: number; of: number; alternative: Alternative | null; out_paise: number; with_paise: number | null };
export type Bill = { rows: Row[]; asking: Asking | null; was: number | null; stands: number };   // was: the total before, struck beside the new one. stands: how many dishes the kitchen will cook

export function billOf(lines: Line[], quote: Quote | null, gone: Gone[], total: number): Bill {
  const sold = new Map((quote?.sold_out ?? []).map((s) => [s.menu_item_id, s]));
  const asks = lines.map((l) => sold.get(l.dish.id)).filter((s): s is SoldOut => !!s && !s.back);
  const open = [...asks.filter((s) => !s.answer).map((s) => s.menu_item_id), ...gone.filter((g) => !g.out).map((g) => g.id)];
  const rows: Row[] = [];
  let stands = 0;
  for (const l of lines) {
    const s = sold.get(l.dish.id), row = { key: l.dish.id, qty: l.qty, name: l.dish.name, paise: l.line_paise };
    if (!s) { stands += l.qty; rows.push({ ...row, ...(l.was_paise !== undefined ? { was: l.was_paise } : {}) }); continue; }
    if (!s.answer) { rows.push({ ...row, state: open[0] === s.menu_item_id ? "now" : "wait", why: "Sold out" }); continue; }
    rows.push({ ...row, state: "out", ask: s.menu_item_id });
    if (s.answer === "swap" && s.alternative) {
      const a = s.alternative, full = a.price_paise * s.qty, off = a.discount_paise * s.qty;
      stands += s.qty;
      rows.push({ key: `${s.menu_item_id}:${a.menu_item_id}`, qty: s.qty, name: a.name, paise: full - off, ...(off > 0 ? { was: full } : {}) });
    }
  }
  for (const g of gone) rows.push({ key: g.id, qty: g.qty, name: g.name, paise: 0, ...(g.out ? { state: "out", ask: g.id } : { state: open[0] === g.id ? "now" : "wait", why: "Not made here" }) });
  const s = sold.get(open[0]), all = [...asks.map((x) => x.menu_item_id), ...gone.map((g) => g.id)];
  const asking = open.length === 0 ? null : { id: open[0], name: s?.name ?? gone.find((g) => g.id === open[0])!.name, gone: !s, at: all.indexOf(open[0]) + 1, of: all.length, alternative: s?.alternative ?? null, out_paise: total, with_paise: s?.to_pay_with_paise ?? null };
  return { rows, asking, was: quote && asks.length > 0 && quote.was_to_pay_paise !== undefined && quote.was_to_pay_paise !== total ? quote.was_to_pay_paise : null, stands };
}

/** The bill after one more answer, at once, without waiting for the server: two dishes are two taps. The server prices the same change right behind it, and the order is checked against it. */
export function answered(q: Quote, items: AskItem[]): Quote {
  const now = new Map(items.map((i) => [i.menu_item_id, i.out ? "out" as const : i.swap ? "swap" as const : null]));
  let quote = q;
  for (const s of q.sold_out ?? []) {
    const to = now.get(s.menu_item_id) ?? null;
    if (to !== s.answer && !s.back && now.has(s.menu_item_id)) quote = change(quote, s.menu_item_id, to);
  }
  return quote;
}
const cost = (s: SoldOut) => (s.alternative ? (s.alternative.price_paise - s.alternative.discount_paise) * s.qty : 0);
function change(q: Quote, id: string, to: Answer | null): Quote {
  const s = q.sold_out!.find((x) => x.menu_item_id === id)!, a = s.alternative;
  if (to === "swap" && !a) return q;
  const before = q.lines ?? [], rest = s.answer === "swap" ? before.filter((l) => l.menu_item_id !== a!.menu_item_id) : before;
  const lines = to === "swap" ? [...rest, { menu_item_id: a!.menu_item_id, name: a!.name, qty: s.qty, unit_paise: a!.price_paise, line_paise: a!.price_paise * s.qty }] : rest;
  // An empty bill has no delivery fee, so the fee is read from the bill when something stands on it, and from a total with one dish when nothing does.
  const one = q.sold_out!.find((x) => x.to_pay_with_paise !== null), fee = before.length ? q.fees.total_paise : one ? one.to_pay_with_paise! - cost(one) : 0;
  const total = !lines.length ? 0 : (before.length ? q.to_pay_paise : fee) - (s.answer === "swap" ? cost(s) : 0) + (to === "swap" ? cost(s) : 0);
  const sold_out = q.sold_out!.map((x) => (x === s ? { ...x, answer: to } : x)).map((x) => ({ ...x, to_pay_with_paise: !x.alternative ? null : x.answer === "swap" ? total : (lines.length ? total : fee) + cost(x) }));
  return { ...q, lines, to_pay_paise: total, fees: lines.length ? (before.length ? q.fees : { ...q.fees, delivery_paise: fee, total_paise: fee }) : { delivery_paise: 0, packaging_paise: 0, total_paise: 0 }, sold_out };
}
