import { test } from "node:test";
import assert from "node:assert/strict";
import { stageTimesOf } from "./stageTimes";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;

test("the 6 steps of a full order", () => {
  const ev = [["order.placed", "13:00"], ["order.accepted", "13:02"], ["order.ready", "13:20"], ["order.picked_up", "13:26"], ["order.arriving", "13:38"], ["order.delivered", "13:41"]].map(([event, hm]) => ({ event, at: t(hm) }));
  assert.deepEqual(stageTimesOf(ev), { placed: t("13:00"), accepted: t("13:02"), ready: t("13:20"), pickedUp: t("13:26"), arriving: t("13:38"), delivered: t("13:41") });
});

test("the earliest event of a kind wins, not the first in the list", () => {
  assert.equal(stageTimesOf([{ event: "order.ready", at: t("13:25") }, { event: "order.ready", at: t("13:20") }]).ready, t("13:20"));
});

test("other events are left out, and nothing is thrown", () => {
  assert.deepEqual(stageTimesOf([{ event: "order.preparing", at: t("13:05") }, { event: "order.cancelled", at: t("13:06") }, { event: "what", at: "x" }]), {});
  assert.deepEqual(stageTimesOf([]), {});
});
