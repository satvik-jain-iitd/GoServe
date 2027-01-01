// The end of an order (CR-0098, 0103, 0141, 0142): the stars, what the customer says in reasons and words, the photo, the complaint number and the money that came back.
// The database holds the rules (20261226100000_order_words.sql); the lists here are the approved drawings', in the same order.
import type { SupabaseClient } from "@supabase/supabase-js";
import { newId } from "./newId";

export type About = "food" | "rider";
export type Said = { reasons: string[]; words: string | null; dishes: string[]; photos: string[] };
export type End = { food: number | null; rider: number | null; has_rider: boolean; rider_name: string | null; said: Partial<Record<About | "cancel", Said>>; complaint: number | null; back: { paise: number; done: boolean; to_upi: boolean }   // to_upi: a person sent it to his UPI (he had paid at the door); else it went back by itself to where he paid from
  | null;
};
type R = [id: string, icon: ReasonIcon, words: string];
export type ReasonIcon = "taste" | "hot" | "bowl" | "box" | "rupee" | "pen" | "leaf" | "cold" | "bag" | "drop" | "clock" | "smile" | "sad" | "care" | "pin" | "neat";

const ELSE: R = ["other", "pen", "Something else"];
const LOW: Record<About, R[]> = {
  food: [["bad_taste", "taste", "Bad taste"], ["not_fresh", "leaf", "Not fresh"], ["cold", "cold", "Came cold"], ["missing", "bag", "Wrong or missing"], ["spilled", "drop", "Spilled or open"], ELSE],
  rider: [["late", "clock", "Came late"], ["rude", "sad", "Was rude"], ["careless", "drop", "Careless with food"], ["not_found", "pin", "Could not find me"], ["money", "rupee", "Asked for money"], ELSE],
};
const MIDDLE: Record<About, R[]> = {
  food: [["taste", "taste", "Taste"], ["hotter", "hot", "Hotter food"], ["bigger", "bowl", "Bigger portion"], ["packing", "box", "Better packing"], ["price", "rupee", "Price"], ELSE],
  rider: [["faster", "clock", "Come faster"], ["politer", "smile", "More polite"], ["more_careful", "care", "More careful"], ["find_me", "pin", "Find me easily"], ["neater", "neat", "Neat and clean"], ELSE],
};
const TOP: Record<About, R[]> = {
  food: [["taste", "taste", "Taste"], ["hot", "hot", "Hot and fresh"], ["portion", "bowl", "Good portion"], ["packing", "box", "Neat packing"], ["price", "rupee", "Worth the price"], ELSE],
  rider: [["on_time", "clock", "On time"], ["polite", "smile", "Polite"], ["careful", "care", "Careful with food"], ["found_me", "pin", "Found me easily"], ["neat", "neat", "Neat and clean"], ELSE],
};
/** The sign and the words of a reason, for whoever reads the answers. */
export const reasonOf = (id: string, loved = false): [ReasonIcon, string] => { const r = (loved ? [TOP] : [LOW, MIDDLE]).flatMap((g) => [...g.food, ...g.rider]).find((x) => x[0] === id) ?? ELSE; return [r[1], r[2]]; };
export const WHY_CANCEL: [string, string][] = [["mistake", "Ordered by mistake"], ["too_long", "It takes too long"], ["changed_mind", "Changed my mind"], ["other", "Something else"]];

export type Ask = { question: string; reasons: R[]; dish: string | null; photo: boolean };
/** What is asked follows the stars: one or two, three or four, five. A dish is asked for only when there is more than one, and never for "could be better". */
export function askFor(about: About, stars: number, dishes: number): Ask {
  const low = stars <= 2, top = stars === 5, food = about === "food";
  return { question: low ? "Sorry. What went wrong?" : top ? "What did you love?" : "What could be better?", reasons: (low ? LOW : top ? TOP : MIDDLE)[about],
    dish: food && dishes > 1 ? (low ? "Which dish?" : top ? "Which one most?" : null) : null, photo: food && low };
}

const NONE: End = { food: null, rider: null, has_rider: true, rider_name: null, said: {}, complaint: null, back: null };
export async function readEnd(c: Pick<SupabaseClient, "rpc">, order: string): Promise<End> {
  const { data, error } = await c.rpc("my_order_rating_v2", { p_order: order });
  if (error) throw error;
  return { ...NONE, ...((data as Partial<End> | null) ?? {}), said: (data as End | null)?.said ?? {} };
}
export type Say = { about: About | "cancel"; reasons: string[]; words?: string; dishes?: string[]; photos?: string[] };
/** The complaint's number, or null; it throws when it was not saved. */
export async function sayOrder(c: Pick<SupabaseClient, "rpc">, order: string, s: Say): Promise<number | null> {
  const { data, error } = await c.rpc("order_say_v1", { p: { order, ...s } });
  if (error || data?.ok !== true) throw error ?? new Error(String(data?.error ?? "not saved"));
  return typeof data.complaint === "number" ? data.complaint : null;
}

const SIDE = 1600, BUCKET = "order-photos";
const byElement = (file: Blob) => new Promise<HTMLImageElement>((done, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); done(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error("photo")); }; i.src = u; });   // Safari before 15
/** The photo of the food, made small on the phone (a camera's file is far bigger than a person needs to see what is wrong). Drawing it afresh also leaves the place and the time the camera wrote into the file behind. */
export async function smallPhoto(file: Blob): Promise<Blob> {
  const img = await (typeof createImageBitmap === "function" ? createImageBitmap(file, { imageOrientation: "from-image" }) : byElement(file)), k = Math.min(1, SIDE / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  if ("close" in img) img.close();
  return new Promise((done, no) => c.toBlob((b) => (b ? done(b) : no(new Error("photo"))), "image/jpeg", 0.82));
}
export async function putPhoto(c: Pick<SupabaseClient, "storage">, order: string, photo: Blob): Promise<string> {
  const name = `${order}/${newId()}.jpg`;
  const { error } = await c.storage.from(BUCKET).upload(name, photo, { contentType: "image/jpeg" });
  if (error) throw error;
  return name;
}
