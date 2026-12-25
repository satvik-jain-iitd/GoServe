// F3-S12: one summary of the night, not one alarm per row (as Uber's data quality monitor).
// An order is clean when none of its findings spoils a use (a note spoils nothing). Synthetic orders are left out.
import type { HealthCheckName, HealthFinding, HealthOrder } from "./health";

export type HealthKitchenLine = { kitchenId: string; ordersChecked: number; ordersClean: number; cleanShare: number | null };
export type HealthSummary = {
  day: string; checkVersion: string; ordersChecked: number; ordersClean: number; cleanShare: number | null;
  perCheck: Partial<Record<HealthCheckName, number>>; kitchens: HealthKitchenLine[];
};
/** The night run's row, read by F3-S14. */
export type HealthRun = { day: string; status: "ok" | "failed"; summary: HealthSummary | null; error: string | null };

const share = (clean: number, checked: number) => (checked === 0 ? null : Math.round((clean / checked) * 1000) / 1000);

export function healthSummary(day: string, orders: readonly HealthOrder[], findings: readonly HealthFinding[], checkVersion: string): HealthSummary {
  const fake = new Set(orders.filter((o) => o.synthetic).map((o) => o.orderId));
  const real = orders.filter((o) => !o.synthetic);
  const counted = findings.filter((f) => f.orderId === undefined || !fake.has(f.orderId));
  const spoiled = new Set(counted.filter((f) => !f.teach && f.orderId !== undefined).map((f) => f.orderId));

  const perCheck: Partial<Record<HealthCheckName, number>> = {};
  for (const f of counted) perCheck[f.check] = (perCheck[f.check] ?? 0) + 1;

  const byKitchen = new Map<string, { checked: number; clean: number }>();
  for (const o of real) {
    const k = byKitchen.get(o.kitchenId) ?? { checked: 0, clean: 0 };
    k.checked += 1;
    if (!spoiled.has(o.orderId)) k.clean += 1;
    byKitchen.set(o.kitchenId, k);
  }
  const kitchens = [...byKitchen].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([kitchenId, k]) => ({ kitchenId, ordersChecked: k.checked, ordersClean: k.clean, cleanShare: share(k.clean, k.checked) }));
  const ordersClean = kitchens.reduce((n, k) => n + k.ordersClean, 0);
  return { day, checkVersion, ordersChecked: real.length, ordersClean, cleanShare: share(ordersClean, real.length), perCheck, kitchens };
}
