// F1-S08: one clean row per order for a model to learn from. It is built field by field, so no person can reach it.
import type { ShownSummary } from "./shownSummary";
import { stageMinutes, type StageMinutes, type StageTimes } from "./stageMinutes";
import { minutesBetween, type IsoTime } from "./time";

export type OrderRowInput = {
  orderId: string; kitchenId: string; status: string; synthetic: boolean;
  promisedAt: IsoTime | null; times: StageTimes; itemCount: number; billPaise: number; shown: ShownSummary | null;
};
export type OrderRow = {
  orderId: string; kitchenId: string; status: string; synthetic: boolean; placedAt: IsoTime;
  promisedMin: number | null; totalMin: number | null; keptPromise: boolean | null; lateMin: number | null;
  stages: StageMinutes; itemCount: number; billPaise: number; firstShownMin: number | null; lastShownMin: number | null;
};

export function orderRow(o: OrderRowInput): OrderRow {
  const stages = stageMinutes(o.times);
  const promisedMin = o.promisedAt ? minutesBetween(o.times.placed, o.promisedAt) : null;
  const late = o.promisedAt && o.times.delivered ? minutesBetween(o.promisedAt, o.times.delivered) : null;
  return {
    orderId: o.orderId, kitchenId: o.kitchenId, status: o.status, synthetic: o.synthetic, placedAt: o.times.placed,
    promisedMin, totalMin: stages.total,
    keptPromise: late === null ? null : late <= 0,
    lateMin: late === null ? null : Math.max(0, late),
    stages, itemCount: o.itemCount, billPaise: o.billPaise,
    firstShownMin: o.shown?.first?.low ?? null, lastShownMin: o.shown?.last?.low ?? null,
  };
}
