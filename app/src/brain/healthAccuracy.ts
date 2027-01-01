// F3-S07: a ride with weak GPS accuracy is marked, and missing accuracy is counted as a note.
// Android getAccuracy is a 68% radius in metres. The phone drops it today (F3-S22, F3-S23 keep it).
import { healthBaseOf, healthFinding, type HealthFinding, type HealthOrder } from "./health";
import type { HealthParams } from "./health.params";
import { healthRidePings } from "./healthPingGap";

/** No ride pings: nothing (no_pings is the gap check's). No number on any: accuracy_missing. Else weak_accuracy above weakShareMax. */
export function healthAccuracy(order: HealthOrder, params: HealthParams): HealthFinding[] {
  const pings = healthRidePings(order);
  if (!pings || pings.length === 0) return [];
  const sure = pings.map((p) => p.accuracyM).filter((a): a is number => typeof a === "number" && Number.isFinite(a));
  if (sure.length === 0) return [healthFinding("accuracy_missing", healthBaseOf(order, params), { pings: pings.length })];
  const weakShare = Math.round((sure.filter((a) => a > params.accuracyMaxM).length / sure.length) * 1000) / 1000;
  return weakShare > params.weakShareMax ? [healthFinding("weak_accuracy", healthBaseOf(order, params), { weakShare, pings: sure.length })] : [];
}
