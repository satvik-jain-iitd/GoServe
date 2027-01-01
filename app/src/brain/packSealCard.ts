// 12-S08: the five numbers of the sealed-bag check (F4-S07 shape), built from PACK_SEAL_PARAMS so no number is written twice.
// No vision model is picked or called; min_quality_score is for golden set v1 (real photos).
import type { AdviserCard } from "./adviserCard";
import { PACK_SEAL_PARAMS } from "./packPhoto.params";
import type { PackSealChose, PackSealSeen } from "./packSeal";

export const PACK_SEAL_CARD: Readonly<AdviserCard> = Object.freeze({
  adviser: "pack_seal_vision@0",
  expected_output_format: "{ bag: 'sealed' | 'open' | 'no_bag', confidence: number }",
  max_latency_ms: PACK_SEAL_PARAMS.maxMs,
  min_quality_score: PACK_SEAL_PARAMS.floor,
  cost_cap_per_call: PACK_SEAL_PARAMS.costCapUsd,
  deterministic_fallback: "the 12-S03 freshness check only; no seal answer",
});

/** Always null: the rule cannot see a seal. */
export const packSealRuleGuess = (_seen: PackSealSeen): PackSealChose | null => null;
