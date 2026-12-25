// 4-S14: a model adviser made of three parts: the question (4-S11), the send, and the safe read (4-S12).
// No timer here: the time limit is the runner's job (shadowOf, F4-S02). No real send exists yet; tests pass fakes.
import type { Adviser } from "./adviser";
import type { RiderRuleParams } from "./rider.params";
import type { RiderAdviserParams } from "./riderAdviser.params";
import type { RiderPicture } from "./riderPicture";
import { riderQuestion } from "./riderQuestion";
import { readRiderReply } from "./riderReply";

export function riderModelAdviser(o: {
  send: (body: object) => Promise<unknown>;
  mayAsk: () => boolean;
  params: RiderAdviserParams;
  ruleParams: RiderRuleParams;
}): Adviser<RiderPicture, { riderId: string; confidence: number; status: "ok" | "low_confidence" }> {
  return {
    name: "rider_model",
    version: o.params.version,
    async advise(seen) {
      if (!o.mayAsk()) return null;
      const q = riderQuestion(seen, o.ruleParams, o.params);
      if (!q) return null;
      let reply: unknown;
      try { reply = await o.send({ model: o.params.model, ...q.body }); } catch { return null; }
      const r = readRiderReply(reply, q, o.params);
      return r.advice && r.status !== "bad_reply" ? { ...r.advice, status: r.status } : null;
    },
  };
}
