// Story #1015 (board E2a): the delivery time comes from the server. order_tracking carries eta_lo_min, eta_hi_min and eta_late (migration 20261108130000), kept by the database
// on every status change and rider ping. The screen shows the best estimate (lo) as one big number that counts down between answers (story 1742: no clock time under it, a promise is minutes). Never a number
// the server did not give: with no answer, or no place to work from, the line says it is working it out.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Eta = { lo: number | null; late: boolean; at: string; floor?: number | null };
// Story items 32, 38: the number stays while the order is late; one line under it says On time, or who the order waits on.
export type EtaView = { kind: "working" } | { kind: "time"; min: number; line: string };

export async function readEta(client: SupabaseClient, orderId: string): Promise<Eta | null> {
  const { data, error } = await client.from("order_tracking").select("eta_lo_min, eta_late, eta_floor_min, updated_at").eq("order_id", orderId).maybeSingle();
  return error || !data ? null : { lo: data.eta_lo_min ?? null, late: !!data.eta_late, at: data.updated_at, floor: data.eta_floor_min ?? null };
}

export function etaView(eta: Eta | null | undefined, now: number, status?: string): EtaView {
  if (!eta || eta.lo === null) return { kind: "working" };
  const start = new Date(eta.at).getTime();
  const raw = Math.ceil(eta.lo - (now - start) / 60_000);
  const waiting = status === "ready" || status === "out_for_delivery" ? "Waiting on the rider" : "Waiting on the kitchen";
  if (eta.floor == null) return { kind: "time", min: Math.max(1, raw), line: eta.late ? waiting : "On time" };   // an older row with no floor: as before
  // Item 33: never below the least the steps left can take, never above the last number the server gave. The line names the wait only while the floor holds the number.
  const held = raw < eta.floor;
  return { kind: "time", min: Math.max(1, Math.min(eta.lo, Math.max(eta.floor, raw))), line: held ? waiting : "On time" };
}

// Item 33b (rule 32): the number the customer saw never goes up. `last` is the last minute shown for this order; a new answer above it is held at it, and the line says who the order waits on.
export function holdView(view: EtaView, last: number | undefined, status?: string): EtaView {
  if (view.kind !== "time" || last === undefined || view.min <= last) return view;
  return { kind: "time", min: last, line: status === "ready" || status === "out_for_delivery" ? "Waiting on the rider" : "Waiting on the kitchen" };
}
