// 8-S13: the speech-to-text seat card and its five numbers (F4-S07 shape). No speech model is wired; none is picked yet.
// Same role as A5-S09 COMMENT_SORTER_CARD. cost_cap_per_call here is in rupees per clip (costUnit), not dollars.
import type { AdviserCard } from "./adviserCard";

export const VOICE_SPEECH_CARD: Readonly<AdviserCard & { version: string; costUnit: "INR per clip" }> = Object.freeze({
  version: "voice_speech_card@1",
  adviser: "speech-none@0",
  expected_output_format: "{ text: string, lang: 'hi-IN' | 'en-IN', confidence?: number }",
  max_latency_ms: 2000,
  min_quality_score: 0.9, // share right on the golden set
  cost_cap_per_call: 0.1,
  costUnit: "INR per clip",
  deterministic_fallback: "the tap: nothing is saved and the cook hears 'Samajh nahi aaya, tap karo'",
});
