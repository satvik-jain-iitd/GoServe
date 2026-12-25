// Stage 9 (CR-0146): nine choices, each made by a fixed rule; where a model watches beside it, how it did, and the owner's yes. The rules of the seat are the copied logic (src/brain/seat*, scorecard).
import type { SupabaseClient } from "@supabase/supabase-js";
import { adviserSpeedOf } from "../brain/adviserSpeed";
import type { DecisionKind, DecisionLine } from "../brain/diary";
import { scoreGuessLine } from "../brain/scoreGuess";
import { scorecardOf } from "../brain/scorecard";
import { SEAT_GATE_PARAMS, SHADOW_PARAMS } from "../brain/seat.params";
import { seatOf, type Seat, type SeatRow } from "../brain/seat";
import { seatGateOf } from "../brain/seatGate";
import { istDayOf } from "../brain/time";
import type { StaffSign } from "../ui/Staff";
import { dayWord } from "./adminDay";

type Rpc = Pick<SupabaseClient, "rpc">;
export type Seats = { seats: SeatRow[]; watching: string[]; lines: DecisionLine[] };
export async function readSeats(c: Rpc, kitchen: string): Promise<Seats | null> { const { data, error } = await c.rpc("admin_seats_v1", { p_kitchen: kitchen }); const a = data as Seats | null; return error || !a || !Array.isArray(a.seats) ? null : a; }
/** Each choice: its sign, its name in the list, its name as a page, and what the rule does. */
export const DECIDES: { kind: DecisionKind; sign: StaffSign | "rider"; title: string; page: string; rule: string }[] = [
  { kind: "rider_choice", sign: "rider", title: "Which rider gets an order", page: "Which rider", rule: "It takes the free rider with the fewest trips today." },
  { kind: "promise", sign: "clock", title: "The minutes we promise", page: "Minutes we promise", rule: "It says the same minutes for every order in the city." },
  { kind: "ready_time", sign: "hot", title: "When the food is ready", page: "When it is ready", rule: "It takes the minutes set for this kitchen." },
  { kind: "kitchen_pick", sign: "hat", title: "Which kitchen cooks", page: "Which kitchen", rule: "It takes the nearest open kitchen that reaches the customer." },
  { kind: "forecast", sign: "bell", title: "How many orders will come", page: "How many orders", rule: "It takes the middle of the last four same weekdays." },
  { kind: "cook_plan", sign: "bowl", title: "How much to cook", page: "How much to cook", rule: "It fills the pots for the orders that will come." },
  { kind: "nudge", sign: "retry", title: "When to offer a later time", page: "A later time", rule: "It offers the first later half hour with room when the kitchen is busy." },
  { kind: "roster", sign: "user", title: "How many riders", page: "How many riders", rule: "It takes the orders that will come and how long a trip takes." },
  { kind: "risk", sign: "none", title: "Which order looks risky", page: "Which order", rule: "It names a large first order, or a refusal before. It stops none." },
];
export const modeWords = (s: Seats, kitchen: string, kind: DecisionKind): string => (seatOf(s.seats, kind, kitchen).mode === "decide" ? "The model decides" : s.watching.includes(kind) ? "The rule · a model watches" : "The rule");
const FIELD: Partial<Record<DecisionKind, [chose: string, real: string]>> = { promise: ["promisedMin", "tookMin"], ready_time: ["readyMin", "tookMin"] };   // what is compared with what really happened
export type Check = { title: string; sub: string; ok: boolean };
export type SeatView = { seat: Seat; watched: boolean; checks: Check[]; pass: boolean; adviser: string | null; since: string | null };
export function seatView(s: Seats, kitchen: string, kind: DecisionKind, now: number): SeatView {
  const seat = seatOf(s.seats, kind, kitchen), f = FIELD[kind], mine = s.lines.filter((l) => l.kind === kind);
  const base: SeatView = { seat, watched: false, checks: [], pass: false, adviser: null, since: seat.yes ? dayWord(seat.yes.at) : null };
  if (!f || !mine.length) return base;
  const lines = mine.map((l) => ({ ...l, outcome: l.outcome && typeof l.outcome[f[1]] === "number" ? { ...l.outcome, [f[0]]: l.outcome[f[1]] } : undefined }) as DecisionLine), to = istDayOf(new Date(now).toISOString()), from = istDayOf(mine[0].at);
  const card = scorecardOf(lines, { kind, kitchenId: kitchen, from, to }, (l) => scoreGuessLine(l, f[0])), P = SEAT_GATE_PARAMS, a = card.adviserCloser === "not_known" ? 0 : card.adviserCloser, r = card.ruleCloser === "not_known" ? 0 : card.ruleCloser, win = a + r ? Math.round((a / (a + r)) * 100) : 0;
  const answered = card.decisions ? Math.round((card.answered / card.decisions) * 100) : 0, forbidden = mine.filter((l) => l.shadow?.chose.status === "bad_reply").length, pass = !forbidden && seatGateOf(card, adviserSpeedOf(lines, SHADOW_PARAMS.maxMs), SHADOW_PARAMS.maxMs, P).pass;
  return { ...base, watched: true, pass, adviser: card.adviser, checks: [
    { title: `Compared on ${card.judged} orders`, sub: `${P.minJudged} are needed`, ok: card.judged >= P.minJudged },
    { title: `Watched for ${card.days} ${card.days === 1 ? "day" : "days"}`, sub: `${P.minDays} are needed`, ok: card.days >= P.minDays },
    { title: `Better in ${win} of 100`, sub: `${P.minWinPer100} are needed`, ok: win >= P.minWinPer100 },
    { title: forbidden ? `${forbidden} forbidden ${forbidden === 1 ? "choice" : "choices"}` : "No forbidden choice", sub: kind === "promise" ? "Never under 25 or over 60 minutes" : "Never less than nothing", ok: !forbidden },
    ...(answered < P.minAnsweredPer100 ? [{ title: `Answered ${answered} of 100`, sub: `${P.minAnsweredPer100} are needed`, ok: false }] : []),
  ] };
}
export async function setSeat(c: Rpc, kitchen: string, kind: DecisionKind, adviser: string | null): Promise<string | null> {
  const { data, error } = await c.rpc("set_decision_seat_v1", { p_kitchen: kitchen, p_kind: kind, p_mode: adviser ? "decide" : "off", p_adviser: adviser, p_daily_cap: 0, p_yes_note: adviser ? "Let it decide, tapped on the page" : null });
  return !error && (data as { ok?: boolean } | null)?.ok ? null : "Could not save. Try again.";
}
