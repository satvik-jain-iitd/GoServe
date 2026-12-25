// F2-S01: one shape and one maker for a diary line (architecture-brief.md section 5, word for word).
import type { Params } from "./params";

export type DecisionKind = "rider_choice" | "promise" | "ready_time" | "kitchen_pick" | "forecast" | "cook_plan" | "nudge" | "roster" | "risk";

export const DECISION_KINDS: readonly DecisionKind[] = Object.freeze([
  "rider_choice", "promise", "ready_time", "kitchen_pick", "forecast", "cook_plan", "nudge", "roster", "risk",
] as const);

export type DecisionLine = {
  id: string;            // made by the caller
  kind: DecisionKind;
  at: string;            // ISO time
  orderId?: string;
  kitchenId?: string;
  seen: Record<string, unknown>;      // what the rule saw
  ruleVersion: string;                // which rule and params version chose
  chose: Record<string, unknown>;     // what it chose
  shadow?: { adviser: string; version: string; chose: Record<string, unknown>; ms: number };
  outcome?: Record<string, unknown>;  // what happened after
  outcomeAt?: string;
};

/** What every decision function answers. */
export type Decision<C> = { chose: C; ruleVersion: string };
/** The shape of every decision function. `seen.now` is the time the rule ran. */
export type Decide<S extends { now: string }, C, P extends Params> = (seen: S, params: P) => Decision<C>;

export type DiaryRefused = { refused: string };
export const isDiaryRefused = (x: unknown): x is DiaryRefused =>
  typeof x === "object" && x !== null && typeof (x as { refused?: unknown }).refused === "string";

/** An ISO time with its zone. */
export const DIARY_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** The facts of one order that an outcome is worked out from. Ids and times only. */
export type DiaryOrderFacts = {
  orderId: string;
  placedAt: string;
  promisedAt?: string;
  acceptedAt?: string;
  readyAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  riderId?: string;
};

/** Whole minutes from one time to another, rounded down. */
export function diaryWholeMinutes(from: string, to: string): number {
  return Math.floor((Date.parse(to) - Date.parse(from)) / 60000);
}

export type DiaryLineInput = {
  id: string;
  kind: string;
  at: string;
  orderId?: string;
  kitchenId?: string;
  seen: Record<string, unknown>;
  ruleVersion: string;
  chose: Record<string, unknown>;
};

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** Makes a line. It keeps its own copy of seen and chose, so the caller can change its lists later. */
export function diaryLine(input: DiaryLineInput): DecisionLine | DiaryRefused {
  if (!(DECISION_KINDS as readonly string[]).includes(input.kind)) return { refused: "unknown_kind" };
  if (!input.ruleVersion) return { refused: "rule_version_missing" };
  const line: DecisionLine = { id: input.id, kind: input.kind as DecisionKind, at: input.at, seen: copy(input.seen), ruleVersion: input.ruleVersion, chose: copy(input.chose) };
  if (input.orderId !== undefined) line.orderId = input.orderId;
  if (input.kitchenId !== undefined) line.kitchenId = input.kitchenId;
  return line;
}
