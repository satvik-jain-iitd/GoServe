// The Supabase side of the phone: an anonymous session (its id is the session id, ADR-010) and the menu read.
// The client is made on first use, so a missing key shows a message instead of a blank page.
import { createClient, isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import { abortIn, endingFetch } from "./abortIn";
import { leaveDevice, wasSignedIn } from "./deviceOwner";
import type { Dish } from "./menu";

let client: SupabaseClient | null = null;
export const getClient = (): SupabaseClient => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("The app is not set up: missing Supabase keys.");
  return (client ??= createClient(url, key, { global: { fetch: endingFetch() } }));   // every read and login has an end, so Try again can ask again
};

// Every Sign out button ends this phone's login only. The default scope is global and ends the same person's logins on every phone and app (story 1583).
// Only deleting the account signs out global: the account is gone everywhere.
// Story 1586: this tab is signing out on purpose (the page reloads right after). The customer app's SIGNED_OUT listener stays quiet then; it is for a login that was lost, not one that was ended here.
let leaving = false;
export const markLeaving = () => { leaving = true; };
export const isLeaving = () => leaving;
// Story 1996: it also drops the person's details kept on this phone (leaveDevice), so the next person does not see them.
// Review of 1996 (e2e G4): the staff apps share the login with the customer tab, not the customer's bag, so their sign out leaves the phone's details alone.
const staffApp = (path: string) => /^\/(admin|kitchen|rider)(\/|$)/.test(path);
// 24 Dec: whoever signs out is told nothing more on this phone, in all four apps (main.tsx says how; it never holds the sign out for more than 2 seconds).
let lastThing: (() => Promise<void>) | null = null;
export const beforeSignOut = (f: () => Promise<void>) => { lastThing = f; };
export const signOutHere = async (c: SupabaseClient = getClient(), s?: Parameters<typeof leaveDevice>[0], path: string = typeof window === "undefined" ? "/" : window.location.pathname) => { markLeaving(); if (!staffApp(path)) leaveDevice(s); await lastThing?.(); return c.auth.signOut({ scope: "local" }); };

// Retries are off and the wait is short: with a bad network the saved menu should show in seconds, not after the library's retries.
const MENU_TIMEOUT_MS = 4000;
// Story 1589: the veg mark of the dishes of an old order (another kitchen's rows are readable by every customer: policy menu_read). A row that is gone is not in the answer.
export async function fetchDishVeg(ids: string[]): Promise<Record<string, boolean>> {
  const { data, error } = await getClient().from("menu_items").select("id, veg").in("id", ids);
  if (error) throw error;
  return Object.fromEntries((data ?? []).filter((r) => typeof r.veg === "boolean").map((r) => [r.id as string, r.veg as boolean]));
}
export async function fetchMenuRows(kitchenId?: string): Promise<Dish[]> {
  if (navigator.onLine === false) throw new Error("offline");
  let q = getClient().from("menu_items").select("id, name, price_paise, image_url, image_credit, veg, category, available, description");   // story #619: a sold-out dish comes too, with its flag
  if (kitchenId) q = q.eq("kitchen_id", kitchenId);
  const { data, error } = await q.order("name")
    .retry(false).abortSignal(abortIn(MENU_TIMEOUT_MS));
  if (error) throw error;
  return data ?? [];
}

// Design review, SCREEN-001, card CR-0002 (owner, 9 Dec 2026): the server could not be reached (no network, a dropped request). That is not an answer
// about the login, so the app shows the no-internet screen and keeps a saved sign-in, where it used to show the sign-in screen.
export const unreachable = (e: unknown): boolean =>
  isAuthRetryableFetchError(e) || (typeof e === "object" && e !== null && (e as { unreachable?: unknown }).unreachable === true) || (typeof navigator !== "undefined" && navigator.onLine === false);

// #1235: with no network getUser gives nobody. That is "not known", not "a guest", so the saved login answers.
export async function whoAmI(c: Pick<SupabaseClient, "auth">): Promise<{ guest: boolean; email: string | null }> {
  const { data, error } = await c.auth.getUser();
  const user = data.user ?? (error && unreachable(error) ? (await c.auth.getSession()).data.session?.user : null);
  return { guest: user?.is_anonymous !== false, email: user?.email ?? null };
}

// Two parts of the screen can ask at the same moment (the sign-in line and the order list): they share one request, so only one anonymous user is made.
let starting: Promise<string> | null = null;
export function ensureSession(): Promise<string> {
  starting ??= (async () => {
    const c = getClient();
    const { data } = await c.auth.getSession();
    if (data.session) return data.session.user.id;
    const res = await c.auth.signInAnonymously();
    if (res.error || !res.data.user) throw Object.assign(new Error("Could not connect. Check your internet and try again."), { unreachable: unreachable(res.error) });
    return res.data.user.id;
  })().finally(() => { starting = null; });
  return starting;
}

// Story 1586: the customer's sign-in ended (lost, refused, or the phone's login is only a guest). The customer app shows the wall; nothing is ordered as a guest.
export class SessionEnded extends Error {
  constructor() { super("The sign-in ended."); }
}
// The customer app's session: a real user, or SessionEnded when the phone's real owner lost the login. A guest login with no real owner on the phone (a first visit, or a phone-code
// customer, whose user stays anonymous with the phone attached) is left as before. A phone that never had a real user still gets a first login.
export async function ensureCustomerSession(): Promise<string> {
  const u = (await getClient().auth.getSession()).data.session?.user;
  if (u && !u.is_anonymous) return u.id;
  if (wasSignedIn()) throw new SessionEnded();   // a real user whose login is gone: the wall, not a guest
  return u ? u.id : ensureSession();
}

// The rider on a customer's order, once there is one (story D2). The database answers only for the caller's own order.
export type RiderCard = { name: string; phone: string };
export async function fetchRiderCard(orderId: string): Promise<RiderCard | null> {
  const { data, error } = await getClient().rpc("order_rider", { p_order: orderId });
  if (error || !Array.isArray(data) || !data[0]?.phone) return null;
  return { name: data[0].name || "Your rider", phone: data[0].phone };
}
