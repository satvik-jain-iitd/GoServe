// F4-S03: no personal field reaches an adviser. Reuses the diary guard's key walk (F2-S05).
// Web origin/main d7bd1305: ops/n8n/order/code/decide_guard.js:2,15 (ids, free flag, distance and trips only).
import type { DecisionLine } from "./diary";
import { diaryGuard } from "./diaryGuard";

/** The first personal key in `seen`, by path. Callers pass DIARY_GUARD_PARAMS.refusedWords; F6 owns the list. */
export function seatSeenCheck(seen: unknown, personalKeys: readonly string[]): { ok: true } | { ok: false; why: "personal_field"; path: string } {
  const found = diaryGuard({ seen } as DecisionLine, { version: "seat_guard_keys@1", refusedWords: personalKeys });
  if (found.length === 0) return { ok: true };
  return { ok: false, why: "personal_field", path: found[0].slice("personal_key:seen.".length) };
}
