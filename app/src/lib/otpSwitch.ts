// The admin's switches for the ways to sign in: the phone code (story 829), the email (story #1961), Google (CR-0052). What the apps read at their start is app_status_v1 (appStatus.ts).
import type { SupabaseClient } from "@supabase/supabase-js";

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
