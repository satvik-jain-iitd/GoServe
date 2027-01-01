// 4-S12: read a model's answer safely. A label maps back to a real rider id; anything odd is bad_reply. Never throws.
import type { RiderAdviserParams } from "./riderAdviser.params";
import type { RiderLabel, RiderQuestion } from "./riderQuestion";

export type RiderReply = { advice: { riderId: string; confidence: number } | null; status: "ok" | "low_confidence" | "bad_reply" };

const riderBadReply = (): RiderReply => ({ advice: null, status: "bad_reply" });

/** Expects { answers: { rider: { type: "choice", choice, confidence } } }, the web decisions shape. */
export function readRiderReply(reply: unknown, q: RiderQuestion, params: RiderAdviserParams): RiderReply {
  try {
    const a = (reply as { answers?: { rider?: unknown } } | null)?.answers?.rider as { type?: unknown; choice?: unknown; confidence?: unknown } | undefined;
    if (!a || typeof a !== "object" || a.type !== "choice") return riderBadReply();
    const { choice, confidence } = a;
    if (typeof choice !== "string" || !Object.hasOwn(q.body.questions.rider.criteria, choice)) return riderBadReply();
    if (typeof confidence !== "number" || !(confidence >= 0 && confidence <= 1)) return riderBadReply();
    const riderId = choice === "none" ? "none" : q.labels[choice as RiderLabel];
    if (!riderId) return riderBadReply();
    return { advice: { riderId, confidence }, status: confidence < params.minConfidence ? "low_confidence" : "ok" };
  } catch {
    return riderBadReply();
  }
}
