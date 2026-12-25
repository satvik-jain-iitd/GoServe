// F5-S17: the whole morning brief from its read inputs, in one pure call, so the screen, the golden set
// and a later server sender all make the same page. The words are drafts for the owner.
import type { Brief } from "./brief";
import type { BriefParams } from "./brief.params";
import { briefDiaryLines } from "./briefDiary";
import { briefHealthLines, type BriefHealth } from "./briefHealth";
import { briefModelLines } from "./briefModels";
import { briefOrderLines } from "./briefOrders";
import { briefOf } from "./briefPage";
import { briefPromiseLines } from "./briefPromise";
import { briefModelViews } from "./briefSeats";
import type { DecisionLine } from "./diary";
import { diaryCoverage } from "./diaryCoverage";
import type { OrderRow } from "./orderRow";
import type { SeatRow } from "./seat";
import type { IstDay } from "./time";

/** rows: the notebook rows (F1 OrderRow) of the day. A null input means that read gave no answer. */
export type BriefInputs = {
  day: IstDay; rows: OrderRow[] | null; weekBefore: OrderRow[] | null; kitchenNames: Record<string, string> | null;
  health: BriefHealth | null; lines: DecisionLine[] | null; seats: SeatRow[] | null; modelLines: DecisionLine[] | null; extraCameIn: string[];
};

const BRIEF_ENDED: readonly string[] = Object.freeze(["delivered", "cancelled"]);

export function briefOfInputs(x: BriefInputs, p: BriefParams): Brief {
  const ended = (x.rows ?? []).filter((r) => !r.synthetic && BRIEF_ENDED.includes(r.status)).map((r) => r.orderId);
  const coverage = x.rows !== null && x.lines !== null ? diaryCoverage(ended, x.lines) : null;
  const kitchens = [...new Set((x.rows ?? []).map((r) => r.kitchenId))];
  const views = x.seats === null ? null : briefModelViews(x.seats, kitchens, x.modelLines ?? [], x.day, p);
  return briefOf(x.day, {
    cameIn: [...briefOrderLines(x.rows, x.weekBefore, x.kitchenNames), ...briefPromiseLines(x.rows, p)],
    missing: [...briefHealthLines(x.health, p), ...briefDiaryLines(coverage, p)],
    models: briefModelLines(views),
  }, x.extraCameIn, p);
}
