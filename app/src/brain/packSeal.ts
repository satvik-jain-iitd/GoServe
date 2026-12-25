// 12-S07: the scorer for a sealed-bag guess. A guess under the confidence floor is unsure, never right.
import { PACK_SEAL_PARAMS, type PackSealParams } from "./packPhoto.params";

export type PackBag = "sealed" | "open" | "no_bag";
export type PackSealSeen = { now: string; orderId: string; kitchenId: string; photoPath: string };
export type PackSealChose = { bag: PackBag; confidence: number };
export type PackSealMark = "right" | "wrong" | "unsure";

export function packSealMark(truth: PackBag, guess: PackSealChose | null, params: PackSealParams = PACK_SEAL_PARAMS): PackSealMark {
  if (!guess || !(guess.confidence >= params.minConfidence)) return "unsure";
  return guess.bag === truth ? "right" : "wrong";
}

/** Score is right over all rows, to 2 places; an unsure row counts against it. Null with no rows. */
export function packSealScoreOf(rows: { truth: PackBag; guess: PackSealChose | null }[], params: PackSealParams = PACK_SEAL_PARAMS): { rows: number; right: number; wrong: number; unsure: number; score: number | null } {
  const out = { rows: rows.length, right: 0, wrong: 0, unsure: 0, score: null as number | null };
  for (const r of rows) out[packSealMark(r.truth, r.guess, params)]++;
  if (out.rows > 0) out.score = Math.round((out.right / out.rows) * 100) / 100;
  return out;
}
