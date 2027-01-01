// 7-S08: peak share, the one number epic 7 moves: the busiest window's share of a kitchen's day.
// A later-slot order counts in its slot (deliverFrom), not when it was placed. No order gives null, never 0.
import type { NudgeParams } from "./nudge.params";
import { nudgeIstMinute, nudgeIstTime } from "./nudgeSlots";
import { istDayOf, type IsoTime, type IstDay } from "./time";

export type NudgeOrderTime = { kitchenId: string; placedAt: IsoTime; deliverFrom: IsoTime | null };
export type NudgePeak = { share: number; from: IsoTime; to: IsoTime; peak: number; total: number };

export function nudgePeakShare(orders: NudgeOrderTime[], kitchenId: string, day: IstDay, params: NudgeParams): NudgePeak | null {
  const counts = new Map<number, number>();
  let total = 0;
  for (const o of orders) {
    const t = o.deliverFrom ?? o.placedAt;
    if (o.kitchenId !== kitchenId || istDayOf(t) !== day) continue;
    const w = Math.floor(nudgeIstMinute(t) / params.slotMinutes);
    counts.set(w, (counts.get(w) ?? 0) + 1);
    total++;
  }
  if (total === 0) return null;
  let best = -1, peak = 0;
  for (const [w, n] of counts) if (n > peak || (n === peak && w < best)) { best = w; peak = n; }
  const from = best * params.slotMinutes;
  return { share: Math.round((peak / total) * 100) / 100, from: nudgeIstTime(day, from), to: nudgeIstTime(day, from + params.slotMinutes), peak, total };
}
