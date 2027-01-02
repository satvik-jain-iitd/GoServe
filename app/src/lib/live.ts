// The live order list for one session (story #49): read what is there, then listen for changes (Supabase Realtime).
// Both only see what row level security allows: the device's own session and the ones it joined (ADR-010, ADR-011), or the kitchen's orders for kitchen staff (S-M5).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Order } from "./kitchen";
import { unpaidOnline } from "./unpaid";
import { withPeople } from "./people";
import type { Scope } from "./session";

const PAGE = 1000;   // the API's row cap (PostgREST max-rows): a longer list is read page by page
// What every app may read of an order. The person is asked for apart (people.ts).
export const ORDER_COLS = "id, session_id, kitchen_id, status, items, total_paise, bill, instructions, created_at, updated_at, accepted_at, promised_at, delivered_at, payment_method, paid_at, paid_by, money_due_reason, rider_id, cash_handed_at, cancel_reason, cancelled_by";
const daysAgo = (days: number): string => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - days); return d.toISOString(); };
async function pages(client: SupabaseClient, scope: Scope, keep: string | null): Promise<Order[]> {
  const all: Order[] = [];
  for (let at = 0; ; at += PAGE) {
    let q = client.from("orders").select(ORDER_COLS).eq(scope.column, scope.value);
    if (keep) q = q.or(keep);
    const { data, error } = await q.order("created_at", { ascending: false }).order("id").range(at, at + PAGE - 1);
    if (error) throw error;
    all.push(...((data ?? []) as unknown as Order[]));
    if ((data ?? []).length < PAGE) return all;
  }
}
const LIVE = "status.not.in.(delivered,cancelled)", CASH_HELD = "and(status.eq.delivered,cash_handed_at.is.null,paid_by.eq.cash)";
// #2077: History hides an online order that was never paid, unless a payment row says money came for it.
export async function withMoney(client: SupabaseClient, orders: Order[]): Promise<Order[]> {
  const back = orders.filter((o) => o.status === "cancelled" && o.payment_method === "online").map((o) => o.id);   // #2076: has the money left yet?
  const ids = orders.filter(unpaidOnline).map((o) => o.id);
  if (!ids.length && !back.length) return orders;
  const { data, error } = await client.from("payments").select("order_id, status").in("order_id", [...new Set([...ids, ...back])]).in("status", ["paid", "late", "refund_due", "refunded"]);
  if (error) return orders.map((o) => (ids.includes(o.id) ? { ...o, money: true, moneyUnknown: true } : o));   // not known: better to show an order than to hide one that money came for. The slip claims nothing
  const came = new Set(((data ?? []) as { order_id: string }[]).map((r) => r.order_id));
  const sent = new Set(((data ?? []) as { order_id: string; status: string }[]).filter((r) => r.status === "refunded").map((r) => r.order_id));
  return orders.map((o) => (came.has(o.id) ? { ...o, money: true, refunded: sent.has(o.id) } : o));
}
export async function fetchOrders(client: SupabaseClient, scope: Scope): Promise<Order[]> {
  // The kitchen reads what it shows: every live job, today and yesterday (a day can end after midnight), and cash a rider still holds. It used to read every order it ever had, every 30 seconds.
  if (scope.column === "kitchen_id") return await pages(client, scope, `${LIVE},created_at.gte.${daysAgo(1)},${CASH_HELD}`);
  if (scope.column === "session_id") return await withPeople(client, await withMoney(client, await pages(client, scope, null)));
  // Story 1496: the rider reads today, the admin's past days, every live job (any age) and every cash not yet handed over (any age).
  // A failed read of the number falls back to the largest range, never to a smaller one.
  const { data: pd } = await client.rpc("rider_past_days");
  const days = typeof pd?.days === "number" ? pd.days : 30;
  return await withPeople(client, await pages(client, scope, `updated_at.gte.${daysAgo(days + 2)},${LIVE},${CASH_HELD}`));   // 2 spare days: the kitchen's day can start after midnight
}

// supabase-js reports SUBSCRIBED again after every reconnect, so the caller's reload runs on each rejoin too.
// Returns a function that stops listening. onReady fires once the server confirms the subscription; the caller reads the list again
// then, so an order that arrived in the first moments is not missed.
export function watchOrders(client: SupabaseClient, scope: Scope, onOrder: (order: Order, event: string) => void, onReady?: () => void, onGone?: (id: string) => void, onDown?: () => void): () => void {
  let stopped = false;   // story #967: our own stop() makes supabase-js report CLOSED; that is not a break
  const channel = client
    .channel(`orders-${scope.value}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `${scope.column}=eq.${scope.value}` }, (payload) => {
      if (payload.new && "id" in payload.new) onOrder(payload.new as Order, payload.eventType);
    })
    // A reset deletes orders. Delete events cannot be filtered, so every id arrives; the screen drops only the ids it holds.
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "orders" }, (payload) => {
      const id = (payload.old as { id?: string })?.id;
      if (id) onGone?.(id);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onReady?.();
      else if (!stopped && (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED")) onDown?.();   // story #967: a broken channel reads at once, then the 30 s read keeps going
    });
  return () => {
    stopped = true;
    void client.removeChannel(channel);
  };
}

// Story #967: the safety net under the live channel. A change the channel missed (the phone slept, the socket dropped) still lands within 30 s.
// One read in flight at a time (a slow network never piles reads up); a failed read is tried again on the next tick. Returns a function that stops it.
export function rereadEvery(reload: () => Promise<void>, everyMs = 30_000): () => void {
  let busy = false;
  const timer = setInterval(() => {
    if (busy || (typeof document !== "undefined" && document.visibilityState === "hidden")) return;   // a hidden tab waits; the wake read catches it up
    busy = true;
    reload().catch(() => {}).finally(() => { busy = false; });
  }, everyMs);
  return () => clearInterval(timer);
}
