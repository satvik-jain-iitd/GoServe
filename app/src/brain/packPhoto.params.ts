// 12-S16: every number of the photo step and the seal check, with a version (architecture.md 2.5). Types written by hand.
// Web d7bd1305 ops/n8n/order/code/decide_result.js:5,19 uses 1500 ms and 0.70 for its text decision; these seal numbers are our own.
import type { Params } from "./params";

export type PackPhotoMode = "off" | "ask" | "must";

export type PackPhotoParams = Params & Readonly<{ freshMinutes: number; minWidth: number; maxBytes: number; defaultMode: PackPhotoMode; minBags: number; maxBags: number }>;

export const PACK_PHOTO_PARAMS: PackPhotoParams = Object.freeze({
  version: "pack_photo@2",
  freshMinutes: 10,     // the planner's 10 minutes: an older photo is not of this handover
  minWidth: 640,        // narrower than 640 px and the bag cannot be read
  maxBytes: 3_000_000,  // 3 MB: a phone upload on slow data
  defaultMode: "off",   // owner, 11 Dec 2026: the photo is optional; no step unless an admin sets ask or must (@1 was ask)
  minBags: 1,
  maxBags: 10,          // as packPathOf's photo number cap (12-S02)
});

export type PackSealParams = Params & Readonly<{ maxMs: number; minConfidence: number; costCapUsd: number; floor: number }>;

export const PACK_SEAL_PARAMS: PackSealParams = Object.freeze({
  version: "pack_seal@1",
  maxMs: 4000,          // a vision call is slower than web's 1500 ms text call
  minConfidence: 0.6,   // a guess under 0.6 is not used
  costCapUsd: 0.0006,   // the most one photo check may cost
  floor: 0.9,           // the golden-set score a model must reach before it is trusted
});
