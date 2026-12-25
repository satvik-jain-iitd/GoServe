// What goes when an account is deleted, store by store, made from the keep list (F6).
// The list's order is the plan's order. F1-S17 builds the server change from it, after the lawyer.
import type { KeepList } from "./keepRule";

export type DeletePlan = { delete: string[]; nameOff: { store: string; columns: string[] }[]; keep: string[] };

export function accountDeletePlan(list: KeepList, role: "customer" | "rider"): DeletePlan {
  const plan: DeletePlan = { delete: [], nameOff: [], keep: [] };
  const placed = new Set<string>();
  for (const r of list.rules) {
    if (r.whose !== role && r.whose !== "any") continue;
    if (placed.has(r.store)) continue;
    placed.add(r.store);
    if (r.onAccountDelete === "name_off") plan.nameOff.push({ store: r.store, columns: [...(r.columns ?? [])] });
    else if (r.onAccountDelete === "keep") plan.keep.push(r.store);
    else plan.delete.push(r.store);
  }
  return plan;
}
