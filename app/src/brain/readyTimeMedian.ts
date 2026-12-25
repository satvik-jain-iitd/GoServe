// Epic 2 (2-S05): the median of past trusted cook times, that India hour first, then the kitchen, then a fixed default.
// Port of web kitchen_prep_seconds (app/supabase/migrations/0032_dispatch_batch.sql:54-72, d7bd1305).
// Ours adds the trust filter (readyTimePrep) and the no-peek rule: only orders already Ready at the moment count.
import type { ReadyTimeOrder, ReadyTimeParams } from "./readyTime.params";
import { readyTimePrep } from "./readyTimePrep";
import { median } from "./stats";
import { istHourOf } from "./time";

export type ReadyTimeMedian = { minutes: number; from: "hour" | "kitchen" | "default"; n: number };

export function readyTimeMedian(orders: ReadyTimeOrder[], at: string, params: ReadyTimeParams): ReadyTimeMedian {
  const t = Date.parse(at), start = t - params.windowDays * 86_400_000, hour = istHourOf(at);
  const kitchen: number[] = [], inHour: number[] = [];
  for (const o of orders) {
    const acc = Date.parse(o.acceptedAt);
    if (!(acc > start && acc < t) || o.readyAt === null || !(Date.parse(o.readyAt) <= t)) continue;
    const p = readyTimePrep(o.acceptedAt, o.readyAt, params);
    if (!p.usable || p.minutes === null) continue;
    kitchen.push(p.minutes);
    if (istHourOf(o.acceptedAt) === hour) inHour.push(p.minutes);
  }
  if (inHour.length >= params.minOrders) return { minutes: median(inHour)!, from: "hour", n: inHour.length };
  if (kitchen.length >= params.minOrders) return { minutes: median(kitchen)!, from: "kitchen", n: kitchen.length };
  return { minutes: params.defaultPrepMin, from: "default", n: kitchen.length };
}
