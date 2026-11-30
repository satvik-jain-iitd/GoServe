// Story #1015 (board E2a): the delivery time comes from the server. order_tracking carries eta_lo_min, eta_hi_min and eta_late (migration 20261108130000), kept by the database
// on every status change and rider ping. The screen shows the best estimate (lo) as one big number that counts down between answers (story 1742: no clock time under it, a promise is minutes). Never a number
// the server did not give: with no answer, or no place to work from, the line says it is working it out.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Eta = { lo: number | null; late: boolean; at: string };
// Story items 32, 38: the number stays while the order is late; one line under it says On time, or who the order waits on.
export type EtaView = { kind: "working" } | { kind: "time"; min: number; line: string };

export async function readEta(client: SupabaseClient, orderId: string): Promise<Eta | null> {
  const { data, error } = await client.from("order_tracking").select("eta_lo_min, eta_late, updated_at").eq("order_id", orderId).maybeSingle();
  return error || !data ? null : { lo: data.eta_lo_min ?? null, late: !!data.eta_late, at: data.updated_at };
}

export function etaView(eta: Eta | null | undefined, now: number, status?: string): EtaView {
  if (!eta || eta.lo === null) return { kind: "working" };
  const start = new Date(eta.at).getTime();
  const line = !eta.late ? "On time" : status === "ready" || status === "out_for_delivery" ? "Waiting on the rider" : "Waiting on the kitchen";
  return { kind: "time", min: Math.max(1, Math.ceil(eta.lo - (now - start) / 60_000)), line };
}
