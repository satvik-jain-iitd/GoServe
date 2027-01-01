// F5-S01: every number that sets a mark on the morning brief, in one versioned list.
// Every number is the planner's first guess; set them again after 14 pilot days (like F3-S20).
import type { Params } from "./params";
import type { DecisionKind } from "./diary";

/** Which F4 scorer scores a kind, and the field of `chose` it reads. */
export type BriefScorer = readonly ["guess" | "choice" | "label", string];

export type BriefParams = Params & Readonly<{
  /** Clean share of orders: below this is `watch`. */
  cleanWatch: number;
  /** Clean share of orders: below this is `bad`. */
  cleanBad: number;
  /** Kept-promise share: below this is `watch`. */
  keptWatch: number;
  /** Kept-promise share: below this is `bad`. */
  keptBad: number;
  /** Diary coverage: below this is `bad`. */
  diaryBad: number;
  /** At most this many lines in each part of the page. */
  maxLinesPerPart: number;
  /** How many days a model is judged on. */
  modelDays: number;
  scoreFields: Readonly<Partial<Record<DecisionKind, BriefScorer>>>;
}>;

export const BRIEF_PARAMS: BriefParams = Object.freeze({
  version: "brief@1",
  cleanWatch: 0.95,
  cleanBad: 0.85,
  keptWatch: 0.85,
  keptBad: 0.7,
  diaryBad: 0.9,
  maxLinesPerPart: 5,
  modelDays: 7,
  scoreFields: Object.freeze({
    rider_choice: Object.freeze(["choice", "riderId"] as const),
    ready_time: Object.freeze(["guess", "readyMin"] as const),
    promise: Object.freeze(["guess", "promisedMin"] as const),
    kitchen_pick: Object.freeze(["choice", "kitchenId"] as const),
  }),
});

/** Empty list means the params are fine. */
export function briefParamsCheck(p: BriefParams): string[] {
  const out: string[] = [];
  if (p.cleanBad >= p.cleanWatch) out.push("cleanBad: bad must be below watch");
  if (p.keptBad >= p.keptWatch) out.push("keptBad: bad must be below watch");
  if (!(p.maxLinesPerPart >= 1)) out.push("maxLinesPerPart must be 1 or more");
  return out;
}
