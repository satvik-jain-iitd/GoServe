// F5-S02: one shape for a line of the morning brief and for the whole page.
// The words here are plain drafts; they wait for the owner's yes.
import type { DecisionKind } from "./diary";
import type { IstDay } from "./time";

export type BriefMark = "ok" | "watch" | "bad" | "none";
/** The show order: worst first. */
export const BRIEF_MARKS: readonly BriefMark[] = Object.freeze(["bad", "watch", "none", "ok"] as const);

export type BriefLine = Readonly<{ text: string; mark: BriefMark }>;
export type BriefPartName = "came_in" | "missing" | "models";
export type BriefPart = { name: BriefPartName; title: string; lines: BriefLine[] };
export type Brief = { day: IstDay; version: string; title: string; top: string; parts: BriefPart[] };

export const BRIEF_KIND_WORDS: Readonly<Record<DecisionKind, string>> = Object.freeze({
  rider_choice: "Rider choice", promise: "Promise", ready_time: "Ready time", kitchen_pick: "Kitchen pick",
  forecast: "Forecast", cook_plan: "Cook plan", nudge: "Nudge", roster: "Roster", risk: "Risk",
});

const BRIEF_PART_TITLES: Readonly<Record<BriefPartName, string>> = Object.freeze({
  came_in: "What came in", missing: "What is missing", models: "How models did",
});

/** A line. A blank text or an unknown mark is refused; the text is kept as given. */
export function briefLine(text: string, mark: string): BriefLine | { refused: "empty_text" | "bad_mark" } {
  if (text.trim() === "") return { refused: "empty_text" };
  if (!(BRIEF_MARKS as readonly string[]).includes(mark)) return { refused: "bad_mark" };
  return { text, mark: mark as BriefMark };
}

/** A page with three empty parts and no top line. */
export const emptyBrief = (day: IstDay, version: string, title: string): Brief => ({
  day, version, title, top: "",
  parts: (["came_in", "missing", "models"] as const).map((name) => ({ name, title: BRIEF_PART_TITLES[name], lines: [] })),
});

/** The page as plain text: title, top, then each part after a blank line. */
export function briefText(b: Brief): string {
  const out = [b.title, b.top];
  for (const p of b.parts) out.push("", p.title, ...p.lines.map((l) => `[${l.mark}] ${l.text}`));
  return out.join("\n");
}
