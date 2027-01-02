// Story 1895 (board G2, owner 1 Dec 2026): a live order shows on the menu as a glass capsule above the bottom tabs; one tap opens the order.
// Six states. Minutes are the same as the Placed screen (lib/eta: etaView and holdView); never a clock, never km (rules 30 and 32).
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cancelKind } from "./kitchen";
import { unpaidOnline } from "./unpaid";
import { etaView, holdView, readEta, type Eta, type EtaView } from "./eta";
import { readArriving } from "./arriving";

export type CapsuleState = "placed" | "cooking" | "ready" | "way" | "door" | "declined";
export type CapsuleLine = { state: CapsuleState; head: string; sub: string };
type Row = { payment_method?: string | null; paid_at?: string | null; id: string; status: string; created_at: string; updated_at: string; cancelled_by?: string | null; cancel_reason?: string | null };

const DAY_MS = 24 * 3600 * 1000;
export const DECLINED_SEEN_KEY = "gs-declined-seen";
type Store = Pick<Storage, "getItem" | "setItem">;

const minutes = (v: EtaView) => (v.kind === "time" ? `${v.min} min` : "Working out the time");

export function capsuleView(status: string, view: EtaView, atDoor: boolean, rider: string | null, declined = false): CapsuleLine {
  if (declined) return { state: "declined", head: "Order not taken", sub: "Tap to see why" };
  if (atDoor && status === "out_for_delivery") return { state: "door", head: "At your door", sub: `${rider?.trim() || "Your rider"} is outside` };
  if (status === "out_for_delivery") return { state: "way", head: "On the way", sub: minutes(view) };
  if (status === "ready") return { state: "ready", head: "Food is ready", sub: minutes(view) };
  if (status === "accepted" || status === "preparing") return { state: "cooking", head: "Cooking now", sub: minutes(view) };
  return { state: "placed", head: "Order placed", sub: minutes(view) };
}

/** #2077: money may have left the phone: the bar says so and opens that screen. */
export const CHECKING_LINE: CapsuleLine = { state: "placed", head: "Checking your payment", sub: "Asking your bank" };

export function declinedSeen(store: Pick<Storage, "getItem"> = localStorage): Set<string> {
  try { const v = JSON.parse(store.getItem(DECLINED_SEEN_KEY) ?? "[]"); return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []); } catch { return new Set(); }
}
export function markDeclinedSeen(id: string, store: Store = localStorage): void {
  try { const seen = declinedSeen(store); if (seen.has(id)) return; seen.add(id); store.setItem(DECLINED_SEEN_KEY, JSON.stringify([...seen].slice(-20))); } catch { /* a blocked store: the capsule may show once more, never an error */ }
}

/** The one order the capsule shows: the newest open order, else the customer's newest order of all when the kitchen or admin declined it, it is under 24 hours old and not yet opened, else none (story 1935: an older declined order never takes its place). */
export function capsuleOrder<T extends Row>(orders: T[], seen: Set<string>, now = Date.now(), checking: (id: string) => boolean = () => false): T | null {
  const newest = (a: T, b: T) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0);
  const open = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled" && (!unpaidOnline(o) || checking(o.id))).sort(newest)[0];
  if (open) return open;
  const last = orders.filter((o) => !unpaidOnline(o)).sort(newest)[0];
  return last && cancelKind(last) === "declined" && !seen.has(last.id) && now - (Date.parse(last.updated_at) || 0) < DAY_MS ? last : null;
}

/** The minutes and the door of the order in the capsule: read now and every 30 s; a failed read keeps what is shown (no spinner, no error in the capsule). The number never goes up (rule 32). */
export function useCapsuleLine(client: () => SupabaseClient, id: string | null, status: string, rider: string | null, enabled: boolean): CapsuleLine | null {
  const [eta, setEta] = useState<Eta | null>(null);
  const [atDoor, setAtDoor] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const last = useRef<{ id: string; min?: number }>({ id: "" });
  useEffect(() => {
    setEta(null); setAtDoor(false);
    if (!id || !enabled) return;
    const c = client();
    let alive = true;
    const read = () => {
      void readEta(c, id).then((e) => { if (alive && e) setEta(e); }).catch(() => undefined);
      void readArriving(c, id).then((yes) => { if (alive && yes) setAtDoor(true); }).catch(() => undefined);
      setNow(Date.now());
    };
    read();
    const tick = setInterval(read, 30_000);
    return () => { alive = false; clearInterval(tick); };
  }, [id, enabled]);
  if (!id) return null;
  if (last.current.id !== id) last.current = { id };
  const view = holdView(etaView(eta, now, status), last.current.min, status);
  if (view.kind === "time") last.current.min = view.min;
  return capsuleView(status, view, atDoor, rider);
}
