// 7-S04: is the kitchen in a rush now, read from the server's zone state. Web 0032_dispatch_batch.sql:92,107-108,170 (d7bd1305):
// open; slow when waiting is over slow_ratio 2 x free riders; closed over close_ratio 3. zone_state is written only in batch mode,
// so in per_order mode the row goes stale and the answer is unknown: no nudge shows. That is safe on purpose.
import type { NudgeParams } from "./nudge.params";
import { minutesBetween, type IsoTime } from "./time";

export type NudgeZone = { kitchenId: string; state: "open" | "slow" | "closed"; waiting: number; riders: number; updatedAt: IsoTime };
export type NudgeRush = "calm" | "rush" | "full" | "unknown";

const WORD: Record<string, NudgeRush> = { open: "calm", slow: "rush", closed: "full" };

export function nudgeRush(zone: NudgeZone | null, now: IsoTime, params: NudgeParams): NudgeRush {
  if (!zone) return "unknown";
  const age = minutesBetween(zone.updatedAt, now);
  if (!(age <= params.freshMinutes)) return "unknown";
  return WORD[zone.state] ?? "unknown";
}
