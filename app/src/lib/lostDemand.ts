// A1 (stage 9): one silent line each time we could not take an order. The customer sees nothing of it and waits for nothing; ids and numbers only, no name and no address.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LostDemandStage } from "../brain/lostDemand";
import { lostDemandKindOf } from "../brain/lostDemandKind";

const told = new Set<string>();   // a look is written once for each place in one visit
export function noteLost(c: Pick<SupabaseClient, "rpc">, x: { code: string; stage: LostDemandStage; kitchen?: string | null; pin?: string | null; bag?: { id: string; qty: number }[] }): void {
  const kind = lostDemandKindOf(x.code);
  if (!kind) return;   // a refusal he can still mend, like a changed price
  const key = `${kind}|${x.kitchen ?? ""}|${x.pin ?? ""}`;
  if (x.stage === "look") { if (told.has(key)) return; told.add(key); }
  void c.rpc("lost_demand_add_v1", { p_kind: kind, p_stage: x.stage, p_kitchen: x.kitchen ?? null, p_dishes: (x.bag ?? []).slice(0, 20), p_pin: x.pin && /^[0-9]{6}$/.test(x.pin) ? x.pin : null }).then(() => undefined, () => undefined);
}
export const forgetLooks = (): void => told.clear();   // for tests
