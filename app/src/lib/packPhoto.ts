// Stage 9, sleeping part 12 (CR-0147): the photo of the packed food. It wakes when customers often say Wrong or missing (kitchen_pack_on_v1), never holds back Ready, and the customer sees it on the way.
import type { SupabaseClient } from "@supabase/supabase-js";
import { PACK_PHOTO_PARAMS } from "../brain/packPhoto.params";
import { newId } from "./newId";
import { smallPhoto } from "./orderEnd";

type C = Pick<SupabaseClient, "rpc" | "storage">;
export async function packOn(c: Pick<SupabaseClient, "rpc">, kitchen: string): Promise<boolean> { const { data, error } = await c.rpc("kitchen_pack_on_v1", { p_kitchen: kitchen }); return !error && data === true; }
const say = async (c: C, order: string, path: string | null, width: number | null, bytes: number | null) => { const { data, error } = await c.rpc("pack_say_v1", { p_order: order, p_path: path, p_width: width, p_bytes: bytes }); return !error && (data as { ok?: boolean } | null)?.ok === true; };
export const skipPack = (c: C, order: string): Promise<boolean> => say(c, order, null, null, null);
const today = (now: number) => new Date(now + 330 * 60_000).toISOString().slice(0, 10);
/** Null when it is saved, else the line to show. */
export async function sendPack(c: C, kitchen: string, order: string, file: Blob, now = Date.now()): Promise<string | null> {
  const no = "The photo did not go. Take it again, or skip.";
  try {
    const small = await smallPhoto(file), path = `pack/${kitchen}/${today(now)}/${order}-${newId()}.jpg`;
    if (small.size > PACK_PHOTO_PARAMS.maxBytes) return no;
    const { error } = await c.storage.from("pack").upload(path, small, { contentType: "image/jpeg" });
    return !error && (await say(c, order, path, null, small.size)) ? null : no;
  } catch { return no; }
}
export type Packed = { url: string; at: string };
/** The customer's own order, from Ready until it is at his door; null for every other. */
export async function myPack(c: C, order: string): Promise<Packed | null> {
  const { data, error } = await c.rpc("my_pack_photo_v1", { p_order: order }), a = data as { path?: string; at?: string } | null;
  if (error || !a?.path || !a.at) return null;
  const { data: s } = await c.storage.from("pack").createSignedUrl(a.path, 3600);
  return s?.signedUrl ? { url: s.signedUrl, at: a.at } : null;
}
