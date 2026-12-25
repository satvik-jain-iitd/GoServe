// F5-S11: three made-up days with their exact morning brief text. No person in it: ids and counts only.
// The text is written by hand from the story's acceptance, not by running the code.
// Fix the line function a failing test names, never the saved text, unless the owner changed the words.
import type { BriefInputs } from "../briefOfInputs";
import type { DecisionKind, DecisionLine } from "../diary";
import type { HealthSummary } from "../healthSummary";
import type { OrderRow } from "../orderRow";

export type BriefGoldenDay = { id: "normal" | "empty" | "broken"; madeUp: true; inputs: BriefInputs; text: string };

const DAY = "2026-12-10";
const row = (i: number, status: string, keptPromise: boolean | null, placedAt = "2026-12-10T07:00:00.000Z"): OrderRow => ({
  orderId: `o-${placedAt.slice(0, 10)}-${i}`, kitchenId: "k1", status, synthetic: false, placedAt,
  promisedMin: 45, totalMin: status === "delivered" ? 38 : null, keptPromise, lateMin: keptPromise === false ? 6 : keptPromise ? 0 : null,
  stages: { accept: 1, cook: 15, shelf: 3, ride: 15, door: 4, total: status === "delivered" ? 38 : null },
  itemCount: 2, billPaise: 24000, firstShownMin: 45, lastShownMin: 45,
});
/** 40 orders: 31 delivered and kept, 5 delivered late, 4 cancelled. */
const rows: OrderRow[] = Array.from({ length: 40 }, (_, i) => (i < 31 ? row(i, "delivered", true) : i < 36 ? row(i, "delivered", false) : row(i, "cancelled", null)));
const weekBefore: OrderRow[] = Array.from({ length: 32 }, (_, i) => row(i, "delivered", true, "2026-12-03T07:00:00.000Z"));
const KINDS: DecisionKind[] = ["rider_choice", "promise", "kitchen_pick", "ready_time"];
/** 4 kinds x 40 orders, each with an outcome and a known rule version. */
const lines: DecisionLine[] = rows.flatMap((r) => KINDS.map((kind) => ({
  id: `${kind}:${r.orderId}`, kind, at: r.placedAt, orderId: r.orderId, kitchenId: r.kitchenId, seen: {}, ruleVersion: `${kind}@1`, chose: {}, outcome: { ended: r.status },
})));
const summary = (checked: number, clean: number, perCheck: HealthSummary["perCheck"]): HealthSummary =>
  ({ day: DAY, checkVersion: "data_health@1", ordersChecked: checked, ordersClean: clean, cleanShare: checked ? clean / checked : null, perCheck, kitchens: [] });
const night = (s: HealthSummary) => ({ source: "night" as const, run: { day: DAY, status: "ok" as const, summary: s, error: null } });
const NAMES = { k1: "HSR Test Kitchen" };

export const BRIEF_GOLDEN: readonly BriefGoldenDay[] = Object.freeze([
  {
    id: "normal", madeUp: true,
    inputs: { day: DAY, rows, weekBefore, kitchenNames: NAMES, health: night(summary(40, 34, { ready_at_pickup: 3, ping_gap: 2 })), lines, seats: [], modelLines: null, extraCameIn: [] },
    text: [
      "Thu 10 Dec", "1 thing needs you today.", "",
      "What came in", "[ok] HSR Test Kitchen: 40 orders (last week 32). 36 delivered, 4 cancelled.", "[ok] 31 of 36 delivered on time (86%).", "",
      "What is missing", "[watch] 34 of 40 orders are clean (85%).", "[none] Most marked: Ready tapped at pick-up (3).", "[ok] Every decision left a full line.", "",
      "How models did", "[none] No model is watching yet. The rule makes every decision.",
    ].join("\n"),
  },
  {
    id: "empty", madeUp: true,
    inputs: { day: DAY, rows: [], weekBefore: [], kitchenNames: NAMES, health: night(summary(0, 0, {})), lines: [], seats: [], modelLines: null, extraCameIn: [] },
    text: [
      "Thu 10 Dec", "1 thing needs you today.", "",
      "What came in", "[watch] No order came in.", "",
      "What is missing", "[none] No finished order to check.", "[none] No order to count.", "",
      "How models did", "[none] No model is watching yet. The rule makes every decision.",
    ].join("\n"),
  },
  {
    id: "broken", madeUp: true,
    inputs: { day: DAY, rows, weekBefore, kitchenNames: NAMES, health: null, lines: null, seats: [], modelLines: null, extraCameIn: [] },
    text: [
      "Thu 10 Dec", "2 things need you today.", "",
      "What came in", "[ok] HSR Test Kitchen: 40 orders (last week 32). 36 delivered, 4 cancelled.", "[ok] 31 of 36 delivered on time (86%).", "",
      "What is missing", "[bad] The night check did not run.", "[bad] The decision diary is not recorded yet.", "",
      "How models did", "[none] No model is watching yet. The rule makes every decision.",
    ].join("\n"),
  },
] satisfies BriefGoldenDay[]);
