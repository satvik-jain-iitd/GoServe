import { test } from "node:test";
import assert from "node:assert/strict";
import { nudgeKitchenOrder, type NudgeKitchenRow } from "./nudgeKitchenOrder";

const t = (hm: string) => `2026-12-11T${hm}:00+05:30`;
const row = (id: string, placed: string, cook: string | null = null): NudgeKitchenRow => ({ id, placedAt: t(placed), cookFrom: cook ? t(cook) : null });
const A = row("a", "12:50"), B = row("b", "12:40", "13:33"), C = row("c", "13:15"), D = row("d", "13:36");
const ids = (rows: NudgeKitchenRow[], now: string) => nudgeKitchenOrder(rows, t(now)).map((r) => r.id);

test("a later order waits below", () => {
  assert.deepEqual(ids([B, C, A], "13:20"), ["a", "c", "b"]);
});

test("a due order sorts by its start", () => {
  assert.deepEqual(ids([D, B, C, A], "13:40"), ["a", "c", "b", "d"]);
});

test("waiting orders by start", () => {
  assert.deepEqual(ids([row("w1", "12:00", "14:03"), row("w2", "12:30", "13:48"), A], "13:20"), ["a", "w2", "w1"]);
});

test("pure", () => {
  const input = [D, B, C, A];
  const copy = structuredClone(input);
  assert.deepEqual(nudgeKitchenOrder(input, t("13:40")), nudgeKitchenOrder(input, t("13:40")));
  assert.deepEqual(input, copy);
});
