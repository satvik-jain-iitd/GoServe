// What the menu shows beside its dishes, in one read (server function kitchen_page_v1): today's real photo from the kitchen (CR-0074), the common banner photos and their words
// from Admin (CR-0053), the dish most people ordered, and who cooks under which licence (CR-0187). The menu never waits for it: the last answer for this kitchen stands in,
// and without one the photos that ship with the app show. welcome_photos_v1 is the same for the welcome (CR-0051), read before anybody has signed in.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Slide } from "../ui/Reel";

export type KitchenFood = { name: string; address: string; fssai: string | null; allergens: string[] };
export type KitchenPage = { today: string | null; banner: Slide[]; top: string | null; food: KitchenFood | null };
export const NO_PAGE: KitchenPage = { today: null, banner: [], top: null, food: null };
export const MAX_SLIDES = 6;

const text = (v: unknown) => (typeof v === "string" ? v : "");
const web = (v: unknown) => (/^https:\/\//.test(text(v)) ? text(v) : null);
export function slidesOf(v: unknown): Slide[] {
  return (Array.isArray(v) ? v : []).flatMap((r) => { const src = web(r?.url); return src ? [{ src, line: text(r?.line), under: text(r?.under) }] : []; }).slice(0, MAX_SLIDES);
}
export function pageOf(v: unknown): KitchenPage {
  const r = (v ?? {}) as Record<string, unknown>, f = r.food as Record<string, unknown> | null | undefined;
  return { today: web(r.today_photo), banner: slidesOf(r.banner), top: text(r.top_dish) || null,
    food: f && text(f.name) ? { name: text(f.name), address: text(f.address), fssai: /^\d{14}$/.test(text(f.fssai)) ? text(f.fssai) : null, allergens: Array.isArray(f.allergens) ? f.allergens.filter((x): x is string => typeof x === "string") : [] } : null };
}

const KEY = (id: string) => `gs-kitchen-page:${id}`, WELCOME = "gs-welcome-photos";
const read = (k: string, store: Pick<Storage, "getItem">): unknown => { try { return JSON.parse(store.getItem(k) ?? "null"); } catch { return null; } };
const keep = (k: string, v: unknown, store: Pick<Storage, "setItem">) => { try { store.setItem(k, JSON.stringify(v)); } catch { /* blocked storage: asked again next time */ } };
export const savedPage = (id: string, store: Pick<Storage, "getItem"> = window.localStorage): KitchenPage => pageOf(read(KEY(id), store));
export const savedWelcome = (store: Pick<Storage, "getItem"> = window.localStorage): Slide[] => slidesOf(read(WELCOME, store));

/** null: it could not be read; what stands stays. */
export async function fetchKitchenPage(c: Pick<SupabaseClient, "rpc">, id: string, store: Pick<Storage, "setItem"> = window.localStorage): Promise<KitchenPage | null> {
  try { const { data, error } = await c.rpc("kitchen_page_v1", { p_kitchen: id }); if (error || !data) return null; keep(KEY(id), data, store); return pageOf(data); } catch { return null; }
}
export async function fetchWelcome(c: Pick<SupabaseClient, "rpc">, store: Pick<Storage, "setItem"> = window.localStorage): Promise<Slide[] | null> {
  try { const { data, error } = await c.rpc("welcome_photos_v1"); if (error || !Array.isArray(data)) return null; keep(WELCOME, data, store); return slidesOf(data); } catch { return null; }
}
