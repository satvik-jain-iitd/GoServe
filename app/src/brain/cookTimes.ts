// 5-S02: when a batch must be ready, and when the cook must start it.
import type { IsoTime } from "./time";

export type CookTimes = { readyBy: IsoTime; startBy: IsoTime };

const MIN = 60_000;

/** readyBy = slot start less the lead. startBy = readyBy less the cook time. Throws on a cook time below 0 or not a number. */
export function cookTimesOf(slotFrom: IsoTime, cookMin: number, leadMin: number): CookTimes {
  if (!(cookMin >= 0)) throw new Error("cookMinutes must be 0 or more");
  const ready = Date.parse(slotFrom) - leadMin * MIN;
  return { readyBy: new Date(ready).toISOString(), startBy: new Date(ready - cookMin * MIN).toISOString() };
}
