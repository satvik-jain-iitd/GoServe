// CR-0076 (24 Dec 2026): how you pay. One line in the bill's bar, one sheet with every way: the last used one first, the UPI apps by name, the payment company's own page (card, wallets,
// netbanking), then the two ways at the door. Admin has a switch for each group; the sheet shows only what is on, and place_order_v3 refuses what is off.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DoorMethod } from "./doorMethods";

export type Way = DoorMethod | "phonepe" | "google_pay" | "paytm" | "upi" | "card" | "wallet" | "netbanking";
export type Ways = { door: DoorMethod[]; online: ("upi" | "card")[] };
const APPS: Way[] = ["phonepe", "google_pay", "paytm", "upi"], PAGE: Way[] = ["card", "wallet", "netbanking"], DOOR: DoorMethod[] = ["cash", "upi_door"];

type Words = { row: string; sub?: string; line: string; kind: string };   // row, sub: in the sheet. line: in the bill's bar. kind: the small word under the last used way
export const WAY: Record<Way, Words> = {
  phonepe: { row: "PhonePe", line: "PhonePe", kind: "UPI" }, google_pay: { row: "Google Pay", line: "Google Pay", kind: "UPI" }, paytm: { row: "Paytm", line: "Paytm", kind: "UPI" },
  upi: { row: "Any other UPI app", line: "Any other UPI app", kind: "UPI" },
  card: { row: "Credit or debit card", line: "Credit or debit card", kind: "Pay now" }, wallet: { row: "Wallets", sub: "Paytm, Amazon Pay, MobiKwik", line: "Wallets", kind: "Pay now" }, netbanking: { row: "Netbanking", line: "Netbanking", kind: "Pay now" },
  cash: { row: "Cash", line: "Cash at the door", kind: "At the door" }, upi_door: { row: "UPI", sub: "Scan the rider's QR", line: "UPI at the door", kind: "At the door" },
};
export const isOnline = (w: Way): boolean => !(DOOR as Way[]).includes(w);
export const isApp = (w: Way): boolean => APPS.includes(w);
/** Every way that is on, in the order of the sheet. */
export const waysOn = (w: Ways): Way[] => [...(w.online.includes("upi") ? APPS : []), ...(w.online.includes("card") ? PAGE : []), ...DOOR.filter((d) => w.door.includes(d))];
/** The way the bill shows: what was tapped, else the last used one, else the first way at the door. A way that is off is never shown. null: nothing is known yet. */
export const chosen = (w: Ways | null, pick: Way | null, last: Way | null): Way | null => {
  if (!w) return null;
  const on = waysOn(w);
  return [pick, last].find((x): x is Way => x !== null && on.includes(x)) ?? on.find((x) => !isOnline(x)) ?? on[0] ?? null;
};
export type Group = { title: string; ways: Way[] };
/** The sheet. "Last used" stands only when paying now is possible: with the two ways at the door alone there is nothing to look for. */
export function groups(w: Ways, last: Way | null): Group[] {
  const on = waysOn(w), first = w.online.length > 0 && last && on.includes(last) ? last : null;
  const of = (title: string, list: Way[]): Group => ({ title, ways: list.filter((x) => on.includes(x) && x !== first) });
  return [{ title: "Last used", ways: first ? [first] : [] }, of("Pay now with UPI", APPS), of("Pay now, other ways", PAGE), of("Pay at the door", DOOR)].filter((g) => g.ways.length > 0);
}

const LAST = "gs_pay_last", SEEN = "gs_pay_ways";
const read = (key: string): string | null => { try { return window.localStorage.getItem(key); } catch { return null; } };
const write = (key: string, v: string) => { try { window.localStorage.setItem(key, v); } catch { /* blocked: asked again next time */ } };
export const lastWay = (): Way | null => { const v = read(LAST); return v !== null && v in WAY ? (v as Way) : null; };
export const usedWay = (w: Way): void => write(LAST, w);

const asWays = (v: unknown): Ways | null => {
  const a = v as { door?: unknown; online?: unknown } | null;
  if (!a || !Array.isArray(a.door) || !Array.isArray(a.online)) return null;
  const list = a as { door: unknown[]; online: unknown[] };
  return { door: DOOR.filter((d) => list.door.includes(d)), online: (["upi", "card"] as const).filter((o) => list.online.includes(o)) };
};
/** What this phone was told last: the bill opens with it, so the line does not change under the eyes. */
export const seenWays = (): Ways | null => { try { return asWays(JSON.parse(read(SEEN) ?? "null")); } catch { return null; } };
/** null: the read failed. The bill then keeps what it was told last, and names no way it was never told of. */
export async function fetchWays(c: Pick<SupabaseClient, "rpc">): Promise<Ways | null> {
  try {
    const { data, error } = await c.rpc("pay_ways_v1");
    const w = error ? null : asWays(data);
    if (w) write(SEEN, JSON.stringify(w));
    return w;
  } catch {
    return null;
  }
}
