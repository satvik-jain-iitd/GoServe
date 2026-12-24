// Story 829: the phone code login switch. One row in `settings` (otp_login_on), readable by anyone and in the Realtime publication (migration 20261103100000).
// Story #1961: the email sign-in switch (email_login_on, migration 20261206100000) is read the same way, from its own row.
// The app reads it at start and again when it changes. The event only says "something changed", so the caller reads the row again; a missed event is healed
// by a poll and by the tab coming back to the front, the same way liveMenu.ts heals the menu.
import type { SupabaseClient } from "@supabase/supabase-js";

// CR-0052: the Google switch (google_login_on, migration 20261225100000), the same way.
type Name = "otp_login_on" | "email_login_on" | "google_login_on";

/** true or false when the row says so, null when it is missing, not a boolean, or could not be read. */
async function readSwitch(c: Pick<SupabaseClient, "from">, name: Name): Promise<boolean | null> {
  try {
    const { data, error } = await c.from("settings").select("value").eq("name", name).maybeSingle();
    return !error && typeof data?.value === "boolean" ? data.value : null;
  } catch {
    return null;
  }
}

function watchSwitch(c: Pick<SupabaseClient, "from" | "channel" | "removeChannel">, name: Name, onChange: (on: boolean | null) => void, { pollMs = 8000 } = {}): () => void {
  let alive = true;
  const read = () => { void readSwitch(c, name).then((v) => { if (alive) onChange(v); }); };
  const poll = () => { if (typeof document === "undefined" || !document.hidden) read(); };   // a backgrounded phone does not ask every few seconds
  read();
  const channel = c.channel(`login-switch-${name}`).on("postgres_changes", { event: "*", schema: "public", table: "settings", filter: `name=eq.${name}` }, read).subscribe();
  const timer = pollMs > 0 ? setInterval(poll, pollMs) : undefined;
  const onVisible = () => { if (typeof document !== "undefined" && document.visibilityState === "visible") read(); };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
  return () => {
    alive = false;
    if (timer) clearInterval(timer);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
    void c.removeChannel(channel);
  };
}

export const readOtpSwitch = (c: Pick<SupabaseClient, "from">) => readSwitch(c, "otp_login_on");
export const readEmailSwitch = (c: Pick<SupabaseClient, "from">) => readSwitch(c, "email_login_on");
type Watch = (c: Pick<SupabaseClient, "from" | "channel" | "removeChannel">, onChange: (on: boolean | null) => void, o?: { pollMs?: number }) => () => void;
export const watchOtpSwitch: Watch = (c, f, o) => watchSwitch(c, "otp_login_on", f, o);
export const watchGoogleSwitch: Watch = (c, f, o) => watchSwitch(c, "google_login_on", f, o);
export const watchEmailSwitch: Watch = (c, f, o) => watchSwitch(c, "email_login_on", f, o);

// The admin's side (story 829): who flipped it and when, and the flip itself. Both go through functions that check is_admin() in the database.
export type OtpSwitchAdmin = { on: boolean; updated_by: string | null; updated_at: string };

async function readAdmin(c: Pick<SupabaseClient, "rpc">, fn: string): Promise<OtpSwitchAdmin> {
  const { data, error } = await c.rpc(fn);
  if (error || !data) throw error ?? new Error("no switch");
  return data as OtpSwitchAdmin;
}

/** null when it was saved, else a line to show. */
async function save(c: Pick<SupabaseClient, "rpc">, fn: string, on: boolean): Promise<string | null> {
  const { data, error } = await c.rpc(fn, { p_on: on });
  if (error) return "Could not save. Try again.";
  return data?.ok === true ? null : typeof data?.message === "string" ? data.message : "Could not save. Try again.";
}

export const readOtpSwitchAdmin = (c: Pick<SupabaseClient, "rpc">) => readAdmin(c, "otp_login_get_v2");
export const saveOtpSwitch = (c: Pick<SupabaseClient, "rpc">, on: boolean) => save(c, "otp_login_set_v2", on);
export const readEmailSwitchAdmin = (c: Pick<SupabaseClient, "rpc">) => readAdmin(c, "email_login_get_v2");
export const saveEmailSwitch = (c: Pick<SupabaseClient, "rpc">, on: boolean) => save(c, "email_login_set_v2", on);
export const readGoogleSwitchAdmin = (c: Pick<SupabaseClient, "rpc">) => readAdmin(c, "google_login_get_v2");
export const saveGoogleSwitch = (c: Pick<SupabaseClient, "rpc">, on: boolean) => save(c, "google_login_set_v2", on);
