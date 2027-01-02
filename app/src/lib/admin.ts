// The admin app's data calls and input rules (story A2). Row level security lets only an admin write these tables; the people functions check it again.
import { newId } from "./newId";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shrinkPhoto } from "./photo";

export type KitchenRow = { id: string; name: string; address: string | null; city?: string | null; phone: string | null; pin_codes: string[]; open: boolean; active: boolean; opens_at?: string | null; closes_at?: string | null; lat?: number | null; lng?: number | null; location_accuracy_m?: number | null; location_at?: string | null; busy_until?: string | null; prep_minutes?: number; radius_m?: number; fssai?: string | null };
export type PersonKind = "kitchen" | "rider" | "admin";
// Story #985: the owner account is the one superadmin, hardcoded. The database holds the same address (owner_email() in migration 20261108100000); a unit test checks the two match.
export const OWNER_EMAIL = "satvik.jain@iitdalumni.com";
export const isOwner = (p: { email: string | null }): boolean => (p.email ?? "").trim().toLowerCase() === OWNER_EMAIL;
export type Person = { kind: PersonKind; user_id: string; email: string | null; kitchen_id: string | null; kitchen_name: string | null };

// Pin codes: six digits each, separated by commas or spaces; repeats are dropped; anything else is named back to the admin.
export function parsePins(text: string): { pins: string[]; bad: string[] } {
  const pins: string[] = [];
  const bad: string[] = [];
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    if (!/^\d{6}$/.test(part)) bad.push(part);
    else if (!pins.includes(part)) pins.push(part);
  }
  return { pins, bad };
}

const MESSAGES: Record<string, string> = {
  no_such_user: "No admin account has that email yet. Ask them to sign in to the admin app with Google once, then add them.",   // an admin with no account becomes an invite since story #968; kept for a database without the migration (story 875); only an admin must exist first
  last_admin: "This is the last admin. Add another admin first.",
  owner_admin: "The owner account cannot be removed.",   // story #985
  not_allowed: "Not allowed.",
  invalid_kind: "Pick a role, and a kitchen for kitchen staff.",
  rider_name_needed: "Type the rider's name.",
  rider_name_long: "The name can be at most 40 characters.",
  rider_phone_bad: "Type a 10-digit mobile number.",
  not_a_rider: "This person is not a rider yet.",
  reason_required: "Give a reason for the cancel.",
  cannot_cancel: "This order can no longer be cancelled.",
  already_staff: "This person already works for another kitchen. Remove them there first.",
  staff_needs_google: "This email has a GoServe password. Staff sign in with Google only. Ask them for another Google email.",   // epic 1953: staff rights come only from Google
  kitchens_pin_required: "Give the kitchen at least one pin code.",
  kitchens_phone_format: "The phone must be ten digits and start with 6, 7, 8 or 9.",
  kitchens_hours_differ: "The opening time and the closing time must be different.",
  kitchens_fssai_check: "The food licence has 14 digits.",
  kitchens_prep_minutes_check: "Cooks in: 5 to 90 minutes.",
  kitchens_name_unique: "A kitchen with this name already exists.",
  menu_items_price_positive: "The price must be more than zero.",
  menu_items_name_unique: "This kitchen already has a dish with this name.",
};
export const adminMessage = (error: { message?: string; details?: string } | null): string | null => {
  if (!error) return null;
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(error.message ?? "")) return "No connection. Check the network and try again.";   // story 880: offline is not a database refusal
  if (/violates foreign key constraint "orders_rider/i.test(error.message ?? "")) return "This rider still has orders on record. Try again after the update, or ask the builder.";   // story 880: the old rule, before the migration reaches a database
  if (error.message?.includes("already_staff") && error.details) return `This person already works for ${error.details}. Remove them there first.`;   // story 875: the database names the kitchen
  return Object.entries(MESSAGES).find(([code]) => error.message?.includes(code))?.[1] ?? "That did not work. Try again.";
};

type Client = Pick<SupabaseClient, "from" | "rpc">;
export const isAdmin = async (c: Client): Promise<boolean> => {
  const { data, error } = await c.rpc("is_admin");
  if (error) throw new Error(error.message);   // #1235: "not known" is not "not an admin"
  return data === true;
};
export async function listKitchens(c: Client): Promise<KitchenRow[]> {
  const { data, error } = await c.from("kitchens").select("id, name, address, city, phone, pin_codes, open, active, opens_at, closes_at, lat, lng, location_accuracy_m, location_at, busy_until, prep_minutes, radius_m, fssai").order("name");
  if (error) throw error;
  return (data ?? []) as KitchenRow[];
}
// Story #905: where a kitchen stands. accuracy is in metres from the phone's fix, null when the pin was placed by hand.
export type Loc = { lat: number; lng: number; accuracy: number | null; at: string };
const locColumns = (l: Loc) => ({ lat: l.lat, lng: l.lng, location_accuracy_m: l.accuracy, location_at: l.at });
export const locOf = (k: Pick<KitchenRow, "lat" | "lng" | "location_accuracy_m" | "location_at">): Loc | null =>
  typeof k.lat === "number" && typeof k.lng === "number" ? { lat: k.lat, lng: k.lng, accuracy: k.location_accuracy_m ?? null, at: k.location_at ?? "" } : null;
/** One shape for a new kitchen and for its details (CR-0130). cooks: minutes; reach: metres, only written with a place. */
export type KitchenDetails = { name: string; address: string; city?: string; phone: string; pins: string[]; opensAt: string; closesAt: string; cooks: number; fssai: string; loc?: Loc | null; reach?: number };
const kitchenColumns = (k: KitchenDetails) => ({ name: k.name, address: k.address || null, city: k.city?.trim() || null, phone: k.phone || null, pin_codes: k.pins, opens_at: k.opensAt || null, closes_at: k.closesAt || null, prep_minutes: k.cooks, fssai: k.fssai || null, ...(k.loc ? locColumns(k.loc) : {}), ...(k.reach ? { radius_m: k.reach } : {}) });
export const addKitchen = async (c: Client, k: KitchenDetails) => adminMessage((await c.from("kitchens").insert(kitchenColumns(k))).error);
export const setKitchenPlace = async (c: Client, id: string, loc: Loc, reach: number) => adminMessage((await c.from("kitchens").update({ ...locColumns(loc), radius_m: reach }).eq("id", id)).error);
export const setKitchenDetails = async (c: Client, id: string, k: KitchenDetails) => adminMessage((await c.from("kitchens").update(kitchenColumns(k)).eq("id", id)).error);
export type RiderListRow = { user_id: string; name: string | null; phone: string | null; online: boolean; lat?: number | null; lng?: number | null; updated_at?: string };
export async function listRiders(c: Client): Promise<RiderListRow[]> {
  const { data, error } = await c.from("riders").select("user_id, name, phone, online, lat, lng, updated_at").order("name");
  if (error) throw error;
  return (data ?? []) as RiderListRow[];
}
export async function listPeople(c: Client): Promise<Person[]> {
  const { data, error } = await c.rpc("admin_people");
  if (error) throw error;
  return (data ?? []) as Person[];
}
/** invited true: the email has no account yet, so the database kept an invite that turns into the row on the first Google sign-in (story 875). */
export async function addPerson(c: Client, email: string, kind: PersonKind, kitchen: string | null, rider?: { name: string; phone: string }): Promise<{ error: string | null; invited: boolean }> {
  const { data, error } = await c.rpc("admin_add_person", { p_email: email.trim(), p_kind: kind, p_kitchen: kind === "kitchen" ? kitchen : null, ...(kind === "rider" && rider ? { p_name: rider.name.trim(), p_phone: rider.phone.replace(/ /g, "") } : {}) });
  return error ? { error: adminMessage(error), invited: false } : { error: null, invited: (data as { invited?: boolean } | null)?.invited === true };
}
/** Story 1654: a rider needs a name (at most 40, never cut) and a 10-digit mobile. The database refuses the same, so the rule holds without the app. */
export const riderProblem = (name: string, phone: string): string | null =>
  name.trim() === "" ? MESSAGES.rider_name_needed : name.trim().length > 40 ? MESSAGES.rider_name_long : /^[0-9]{10}$/.test(phone.replace(/ /g, "")) ? null : MESSAGES.rider_phone_bad;
export const setRiderDetails = async (c: Client, user: string, name: string, phone: string) => adminMessage((await c.rpc("admin_set_rider", { p_user: user, p_name: name.trim(), p_phone: phone.replace(/ /g, "") })).error);
export type Invite = { id: string; email: string; kind: "kitchen" | "rider" | "admin"; kitchen_id: string | null; kitchen_name: string | null; created_at: string };
export async function listInvites(c: Client): Promise<Invite[]> {
  const { data, error } = await c.rpc("admin_invites");
  if (error) throw error;
  return (data ?? []) as Invite[];
}
export const cancelInvite = async (c: Client, id: string) => adminMessage((await c.rpc("admin_cancel_invite", { p_id: id })).error);
/** The link an invited person opens: the kitchen app for a cook, the rider app for a rider, the admin app for an admin (story #968). */
export const inviteLink = (kind: "kitchen" | "rider" | "admin", origin: string): string => `${origin.replace(/\/$/, "")}/${kind}/`;
/** Epic 1953 (S14): the claim answers -1 when an invite or the owner email waits but the account also has a password; staff sign in with Google only. */
export const HAS_PASSWORD = "This account also has a GoServe password. Staff sign in with Google only. Ask the owner.";
/** The gate's safety check (story 875): how many waiting invites this signed-in account just claimed. Any failure is 0 and the gate carries on. */
export async function claimInvites(c: Client): Promise<number> {
  try {
    const { data, error } = await c.rpc("claim_my_invites");
    return error || typeof data !== "number" ? 0 : data;
  } catch {
    return 0;
  }
}
const COULD_NOT_REACH = "Could not reach GoServe. Check your connection and try again.";
/** Story #1280 (board A13): the admin turns an off kitchen back on. It comes back closed for orders. null when it worked, else a line that is true for the admin. */
export async function turnKitchenOn(c: Client, kitchenId: string): Promise<string | null> {
  const { data, error } = await c.rpc("kitchen_turn_on", { p_kitchen: kitchenId });
  if (error) {
    if (error.message?.includes("not_allowed")) return "Only an admin can turn a kitchen on.";
    if (error.code === "PGRST202" || !error.code || /fetch|network/i.test(error.message ?? "")) return COULD_NOT_REACH;
    return "Could not turn the kitchen on. Try again.";
  }
  return data?.ok === true ? null : "Could not turn the kitchen on. Try again.";
}
/** Who turned a kitchen off, and when: the newest off row of the log (story #1280). Any failure is "unknown" and the page still stands. */
export type OffInfo = { by: string | null; at: string };
export async function offInfoOf(c: Client, kitchenId: string): Promise<OffInfo | null> {
  try {
    const { data, error } = await c.from("kitchen_active_log").select("by_label, at").eq("kitchen_id", kitchenId).eq("active", false).order("at", { ascending: false }).limit(1);
    if (error || !data?.length) return null;
    return { by: (data[0] as { by_label: string | null }).by_label, at: (data[0] as { at: string }).at };
  } catch {
    return null;
  }
}
export const removePerson = async (c: Client, p: Person) => adminMessage((await c.rpc("admin_remove_person", { p_kind: p.kind, p_user: p.user_id, p_kitchen: p.kitchen_id })).error);

// Menu (story A3). Prices are typed in rupees and kept in paise.
export const rupeesToPaise = (text: string): number | null => {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const paise = Math.round(parseFloat(t) * 100);
  return paise > 0 ? paise : null;
};
const MAX_PHOTO = 3 * 1024 * 1024;
export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];   // raster only: an .svg can carry script (#944)
export const photoProblem = (f: { type: string; size: number }): string | null =>
  !PHOTO_TYPES.includes(f.type) ? "The photo must be a picture." : f.size > MAX_PHOTO ? "The photo must be 3 MB or less." : null;
export const photoPath = (kitchenId: string, fileName: string, id: string): string => {
  const ext = /\.(jpe?g|png|webp|gif)$/i.exec(fileName)?.[1].toLowerCase().replace("jpeg", "jpg") ?? "jpg";
  return `${kitchenId}/${id}.${ext}`;
};

export type DishRow = { ran_out_at?: string | null; id: string; name: string; price_paise: number; available: boolean; veg: boolean; category: string | null; image_url: string | null; description?: string | null };
export async function listDishes(c: Client, kitchenId: string): Promise<DishRow[]> {
  const { data, error } = await c.from("menu_items").select("id, name, price_paise, available, ran_out_at, veg, category, image_url, description").eq("kitchen_id", kitchenId).order("sort").order("name");
  if (error) throw error;
  return (data ?? []) as DishRow[];
}
type Store = SupabaseClient["storage"];
// The photo is shrunk, then uploaded under a new path every time, so a year in the cache is safe. Returns the public address, or null when the upload failed.
export async function uploadDishPhoto(c: { storage: Store }, kitchenId: string, file: File): Promise<string | null> {
  const photo = await shrinkPhoto(file);
  const path = photoPath(kitchenId, photo.name, newId());
  const up = await c.storage.from("menu").upload(path, photo, { contentType: photo.type, cacheControl: "31536000" });
  return up.error ? null : c.storage.from("menu").getPublicUrl(path).data.publicUrl;
}
export async function addDish(c: Client & { storage: Store }, d: { kitchenId: string; name: string; paise: number; veg: boolean; category: string; description?: string; photo: File | null }): Promise<string | null> {
  let image_url: string | null = null;
  if (d.photo) {
    image_url = await uploadDishPhoto(c, d.kitchenId, d.photo);
    if (!image_url) return "The photo could not be uploaded. Try again.";
  }
  return adminMessage((await c.from("menu_items").insert({ kitchen_id: d.kitchenId, name: d.name, price_paise: d.paise, veg: d.veg, category: d.category || null, description: d.description?.trim() || null, image_url })).error);
}
export type DishChange = { description?: string | null; name?: string; price_paise?: number; category?: string | null; veg?: boolean; available?: boolean; image_url?: string };   // story #936: any of these, one update
export const setDish = async (c: Client, id: string, change: DishChange) => adminMessage((await c.from("menu_items").update(change).eq("id", id)).error);
export const deleteDish = async (c: Client, id: string) => adminMessage((await c.from("menu_items").delete().eq("id", id)).error);
