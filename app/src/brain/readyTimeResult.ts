// Epic 2 (2-S09): the scoring result of one guess. A plus miss means the food came late, as F2-S09's errorMin.
import type { ReadyTimeParams } from "./readyTime.params";
import { readyTimePrep, type ReadyTimeTrust } from "./readyTimePrep";

export type ReadyTimeResult = { prepMinutes: number | null; missMinutes: number | null; usable: boolean; why: ReadyTimeTrust | null };

export function readyTimeResult(guessMin: number, acceptedAt: string, readyAt: string | null, params: ReadyTimeParams): ReadyTimeResult {
  const p = readyTimePrep(acceptedAt, readyAt, params);
  return { prepMinutes: p.minutes, missMinutes: p.usable && p.minutes !== null ? p.minutes - guessMin : null, usable: p.usable, why: p.why };
}
