// F4-S23: every number of the adviser seat, in one versioned place.
// Web origin/main d7bd1305: ops/n8n/order/code/decide_result.js:5 (THRESHOLD 0.70); architecture.md 5.1 (1500 ms, no retry).
import type { Params } from "./params";

export type ShadowParams = Params & Readonly<{ maxMs: number; minConfidence: number }>;

export const SHADOW_PARAMS: ShadowParams = Object.freeze({
  version: "shadow_call@1",
  maxMs: 1500,        // an adviser answer later than this is a timeout (architecture.md 5.1, no retry)
  minConfidence: 0.7, // below this the answer is low_confidence (web decide_result.js:5)
});

export type SeatGuardParams = Params & Readonly<{ failStreak: number; pauseMin: number }>;

export const SEAT_GUARD_PARAMS: SeatGuardParams = Object.freeze({
  version: "seat_guard@1",
  failStreak: 3, // this many failed calls in a row pause the seat (first guess)
  pauseMin: 10,  // for this many minutes (first guess)
});

export type SeatGateParams = Params & Readonly<{ minJudged: number; minDays: number; minWinPer100: number; minAnsweredPer100: number }>;

export const SEAT_GATE_PARAMS: SeatGateParams = Object.freeze({
  version: "seat_gate@1",
  minJudged: 200,        // judged decisions before a model may earn a yes (first guess)
  minDays: 14,           // days of watching before a yes (first guess)
  minWinPer100: 60,      // the model must beat the rule this often per 100 judged (first guess)
  minAnsweredPer100: 95, // the model must answer in time this often per 100 calls (first guess)
});

export type ConfidenceTableParams = Params & Readonly<{ minPerRow: number }>;

export const CONFIDENCE_TABLE_PARAMS: ConfidenceTableParams = Object.freeze({
  version: "confidence_table@1",
  minPerRow: 5, // a confidence row with fewer answers than this is not shown as a rate (first guess)
});
