// What a customer may choose about alerts beside the one switch (CR-0175): the question after a meal, and a dish that is sold out today. The server holds them (notice_choices_v1).
import type { SupabaseClient } from "@supabase/supabase-js";

type Rpc = Pick<SupabaseClient, "rpc">;
export type AlertChoices = { how: boolean; dishes: string[] };
type Answer = { ok?: boolean; error?: string; message?: string } | null;
const FAILED = "Could not save. Try again.";

export async function readChoices(c: Rpc): Promise<AlertChoices | null> {
  const { data, error } = await c.rpc("notice_choices_v1");
  const a = data as { how?: boolean; dishes?: string[] } | null;
  return error || !a ? null : { how: a.how !== false, dishes: Array.isArray(a.dishes) ? a.dishes : [] };
}
/** Null when it is saved, else the line to show. */
export async function askMeHow(c: Rpc, on: boolean): Promise<string | null> {
  const { data, error } = await c.rpc("notice_choice_v1", { p_purpose: "how", p_on: on });
  return !error && (data as Answer)?.ok ? null : FAILED;
}
export async function wishDish(c: Rpc, dish: string, on: boolean): Promise<string | null> {
  const { data, error } = await c.rpc("dish_wish_v1", { p_dish: dish, p_on: on });
  const a = data as Answer;
  return !error && a?.ok ? null : a?.message ?? FAILED;
}
