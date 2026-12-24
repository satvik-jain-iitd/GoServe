// Story #588: the bill from POST /quote (the only bill math, backend story #345). The Bill shows these numbers and adds none of its own.
// Behind VITE_OFFERS=1 until the order goes through POST /orders (#590); a quote that cannot be had leaves the Bill as it was.
import { getClient } from "./supabase";

export type Offer = { code: string; title: string; saves_paise: number };
// Story #619 layer c: the server's one alternative for a sold-out dish; discount_paise is per unit.
export type Alternative = { menu_item_id: string; name: string; price_paise: number; discount_paise: number };
// CR-0101 (24 Dec 2026): one sold-out dish of the bill. to_pay_with_paise is the bill if the alternative is swapped in; if the dish is taken out the bill is to_pay_paise as it stands.
// back: the customer took it out and it is on sale again.
export type Answer = "swap" | "out";
export type SoldOut = { menu_item_id: string; name: string; qty: number; line_paise: number; back?: true; answer: Answer | null; alternative: Alternative | null; to_pay_with_paise: number | null };
export type AskItem = { menu_item_id: string; qty: number; swap?: boolean; out?: boolean };
export type Quote = {
  item_total_paise: number; fees: { delivery_paise: number; packaging_paise: number; total_paise: number };
  discount_paise: number; coupon: { code: string; title: string } | null; tax_paise: number; tax_mode: "inclusive" | "exclusive"; to_pay_paise: number; offers: Offer[];
  lines?: { menu_item_id: string; name: string; qty: number; unit_paise: number; line_paise: number }[];   // the priced lines; after a swap the new dish is here
  early_friend_paise?: number;   // story #1145: the early-friend gift the server gave; to_pay_paise already has it off
  sold_out?: SoldOut[]; was_to_pay_paise?: number;   // CR-0101: every sold-out dish in one answer, and what the bill was before
  swap_discount_paise?: number; swaps?: { from: string; to: string; discount_paise: number }[];   // only after a swap (layer b); discount_paise includes the swap discount
};
export type QuoteResult = { ok: true; quote: Quote } | { ok: false; error: string; message: string };
export const OFFERS_ON = import.meta.env.VITE_OFFERS === "1";

export async function fetchQuote(input: { kitchenId: string; pin: string; items: AskItem[]; code: string | null; none?: boolean; feeAsOf?: string | null }): Promise<QuoteResult> {
  const down: QuoteResult = { ok: false, error: "network", message: "Could not reach GoServe. Try again." };
  try {
    const token = (await getClient().auth.getSession()).data.session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY;
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/quote`, {
      method: "POST", headers: { "content-type": "application/json", apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, authorization: `Bearer ${token}` },
      body: JSON.stringify({ kitchen_id: input.kitchenId, lines: input.items.map((i) => ({ ...i, option_ids: [] })), address: { pin_code: input.pin }, ask: true, ...(input.feeAsOf ? { fee_as_of: input.feeAsOf } : {}), ...(input.code ? { coupon_code: input.code } : {}), ...(input.none ? { no_coupon: true } : {}) }),
    });
    const a = await res.json().catch(() => null);
    if (res.ok && a?.ok && Number.isInteger(a.to_pay_paise)) return { ok: true, quote: { ...a, offers: Array.isArray(a.offers) ? a.offers : [] } };
    if (a?.ok === false && typeof a.error === "string" && typeof a.message === "string") return { ok: false, error: a.error, message: a.message };
    return { ok: false, error: "unavailable", message: "The price is not available. Try again." };   // a 502 or anything outside the contract: the server was reached but gave no price (story 1766)
  } catch {
    return down;
  }
}
// Story #995: the Bill and Place order ask the server the same question. With the offers off in this build the question is "no coupon", because the server picks a personal coupon
// (the apology coupon of a late order) by itself when nobody says otherwise, and then its total is not the one the Bill shows.
export const askFor = (off: boolean, pick: { code: string | null; none: boolean }): { code: string | null; none: boolean } => (off ? { code: null, none: true } : pick);
