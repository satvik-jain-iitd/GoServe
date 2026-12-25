// F3-S09: a diary line older than outcomeMaxH hours with no outcome can never be scored, so it is marked.
// The time comes in as `now`; no clock is read.
import type { DecisionLine } from "./diary";
import { healthFinding, type HealthFinding } from "./health";
import type { HealthParams } from "./health.params";
import { istDayOf } from "./time";

export function healthNoOutcome(lines: DecisionLine[], now: string, params: HealthParams): HealthFinding[] {
  const out: HealthFinding[] = [];
  for (const line of lines) {
    if (line.outcome !== undefined) continue;
    const hours = (Date.parse(now) - Date.parse(line.at)) / 3_600_000;
    if (!(hours > params.outcomeMaxH)) continue;
    const ageH = Math.round(hours * 10) / 10;
    out.push(healthFinding("no_outcome", {
      checkVersion: params.version, day: istDayOf(line.at), orderId: line.orderId, kitchenId: line.kitchenId, lineId: line.id,
    }, { kind: line.kind, ageH }));
  }
  return out;
}
