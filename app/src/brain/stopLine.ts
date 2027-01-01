// A2-S08: one stop line for each stopped order. The code comes from, in this order: an owner's fix, a person's pick,
// a fixed server line, the word sorter. Nothing known gives not_given. It never throws.
import { reasonNormal, sortReasonWords } from "./reasonWords";
import type { ReasonWordsParams } from "./reasonWords.params";
import { whoStopped } from "./stopActor";
import { fixedStopCode } from "./stopFixed";
import { stopLossOf, type StopLoss } from "./stopLoss";
import { stopSideOf, type StopActor, type StopCode, type StopSide } from "./stopReason";
import { stopStepOf, type StopEvent, type StopStep } from "./stopStep";
import { minutesBetween } from "./time";

export type StopSource = "owner" | "picked" | "fixed" | "sorted" | "none";
export type StopFacts = {
  orderId: string;
  kitchenId: string;
  placedAt: string;
  stoppedAt: string;
  cancelledBy: string | null;
  cancelActor: string | null;
  words: string | null;
  events: StopEvent[] | null;
  picked?: { code: StopCode; by: "person" | "owner" } | null;
};
export type StopLine = {
  orderId: string;
  kitchenId: string;
  by: StopActor | null;
  step: StopStep | null;
  minutes: number;
  code: StopCode;
  source: StopSource;
  side: StopSide;
  loss: StopLoss | null;
  words: string | null;
  ruleVersion: string;
  shadow?: { adviser: string; version: string; chose: Record<string, unknown>; ms: number };
};

function codeOf(f: StopFacts, by: StopActor | null, params: ReasonWordsParams): { code: StopCode; source: StopSource } {
  if (f.picked) return { code: f.picked.code, source: f.picked.by === "owner" ? "owner" : "picked" };
  const fixed = fixedStopCode(f.words);
  if (fixed) return { code: fixed, source: "fixed" };
  if (f.words && reasonNormal(f.words) && by && by !== "system") {
    const code = sortReasonWords({ words: f.words, actor: by }, params).chose.code;
    return { code, source: code === "unknown" ? "none" : "sorted" };
  }
  return { code: "not_given", source: "none" };
}

export function stopLineOf(f: StopFacts, params: ReasonWordsParams): StopLine {
  const by = whoStopped(f.cancelledBy, f.cancelActor);
  const step = f.events ? stopStepOf(f.events) : null;
  const { code, source } = codeOf(f, by, params);
  return {
    orderId: f.orderId,
    kitchenId: f.kitchenId,
    by,
    step,
    minutes: Math.round(minutesBetween(f.placedAt, f.stoppedAt) * 10) / 10,
    code,
    source,
    side: stopSideOf(code),
    loss: stopLossOf(step),
    words: f.words,
    ruleVersion: params.version,
  };
}
