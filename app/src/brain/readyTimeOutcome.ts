// F2-S09: how far the ready-time guess was off. Above 0 means the food was later than the guess.
// Today's guess is kitchen_prep_seconds, accepted to ready (web origin/main d7bd1305, app/supabase/migrations/0032_dispatch_batch.sql:54-72).
import { diaryWholeMinutes, type DiaryOrderFacts } from "./diary";

export function readyTimeOutcome(chose: Record<string, unknown>, facts: DiaryOrderFacts): Record<string, unknown> | null {
  const guessedMin = chose.readyMin;
  if (typeof guessedMin !== "number") return null;
  if (!facts.readyAt) return facts.cancelledAt ? { endedAs: "cancelled" } : null;
  if (!facts.acceptedAt) return null;
  const tookMin = diaryWholeMinutes(facts.acceptedAt, facts.readyAt);
  return { guessedMin, tookMin, errorMin: tookMin - guessedMin };
}
