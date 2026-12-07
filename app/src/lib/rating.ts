// Story 1680 (epic 2002): the Food and Rider stars of a delivered order. A tap saves at once through rate_my_order_v1 (who saves is read from
// the token by the database). One call at a time per row: a tap made while a save is out waits, and only the newest waiting tap is sent, so the
// last tap wins even when answers come back out of order. A failed save puts the last saved stars back.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Field = "food" | "rider";
export type RowState = { shown: number | null; saved: number | null; busy: boolean; failed: boolean };
export type Saved = { food: number | null; rider: number | null; has_rider: boolean };

export function rowSaver(field: Field, saved0: number | null, save: (field: Field, score: number) => Promise<boolean>, onState: (s: RowState) => void, count?: (p: { field: Field; score: number }) => void) {
  let saved = saved0, shown = saved0, busy = false, waiting: number | null = null;
  const tell = (failed = false) => onState({ shown, saved, busy, failed });
  const send = async (score: number) => {
    busy = true;
    tell();
    const ok = await save(field, score).catch(() => false);
    busy = false;
    if (!ok) { waiting = null; shown = saved; tell(true); return; }
    saved = score;
    count?.({ field, score });
    const next = waiting;
    waiting = null;
    if (next !== null && next !== saved) return send(next);
    tell();
  };
  return {
    tap(score: number) {
      shown = score;
      if (busy) { waiting = score; tell(); return; }
      if (score === saved) { tell(); return; }
      void send(score);
    },
  };
}

export async function readRating(client: SupabaseClient, order: string): Promise<Saved | null> {
  const { data, error } = await client.rpc("my_order_rating_v1", { p_order: order });
  if (error) throw error;
  return (data as Saved | null) ?? null;
}

export async function saveRating(client: SupabaseClient, order: string, field: Field, score: number): Promise<boolean> {
  const { data, error } = await client.rpc("rate_my_order_v1", { p_order: order, p_field: field, p_score: score });
  return !error && (data as { ok?: boolean } | null)?.ok === true;
}
