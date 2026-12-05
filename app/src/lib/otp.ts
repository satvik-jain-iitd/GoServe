// Story #551: the phone code at checkout. /otp/send and /otp/verify link the number to the guest's own user; a number that belongs to someone else
// (phone_in_use) can sign in with Supabase's own phone sign-in, and /otp/claim then moves the guest's orders to that account (story #558).
// The words of a refusal are the server's (the contract's). A server fault with an error word but no message gets our line for that word (story #786); only a lost network, or an answer that is not JSON, gets the network line.
import { getClient } from "./supabase";
import { claimDevice, GUEST_KEY } from "./deviceOwner";

type Session = { access_token: string; refresh_token: string };
export type OtpResult = { ok: true; phone?: string; session?: Session } | { ok: false; error: string; message: string };
const NETWORK: OtpResult = { ok: false, error: "network", message: "Could not reach GoServe. Try again." };
const FAULTS: Record<string, string> = { otp_unavailable: "Codes are down for a moment. Try again in a minute." };
const FAULT = "Something went wrong on our side. Try again in a minute.";
export const toPhone = (digits: string) => `+91${digits}`;
export const showPhone = (d: string) => `+91 ${d}`;   // story #1044: ten digits together, never split
export const isMobile = (d: string) => /^[6-9]\d{9}$/.test(d);
// Stories #1955, #1956, #1957: what a typed or pasted value becomes. Devanagari digits count as digits; everything else that is not a digit goes.
const digitsOf = (s: string) => s.replace(/[\u0966-\u096F]/g, (c) => String(c.charCodeAt(0) - 0x0966)).replace(/\D/g, "");
export const cleanPhone = (s: string): string => {
  let d = digitsOf(s);
  if (d.length > 10) d = d.replace(/^(0091|91|0)/, "");   // +91, 0091 or a trunk 0 in front of the ten digits
  return d.slice(0, 10);
};
export const cleanEmail = (s: string) => s.trim().toLowerCase();
export const isEmail = (s: string) => s.length <= 254 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(s);
export const cleanCode = (s: string) => digitsOf(s).slice(0, 6);

async function call(route: "send" | "verify" | "claim", body: object, token?: string): Promise<OtpResult> {
  try {
    const t = token ?? (await getClient().auth.getSession()).data.session?.access_token ?? "";
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/otp/${route}`, {
      method: "POST", headers: { "content-type": "application/json", apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, authorization: `Bearer ${t}` }, body: JSON.stringify(body),
    });
    const a = await res.json().catch(() => null);
    if (res.ok && a?.ok) return { ok: true, phone: typeof a.phone === "string" ? a.phone : undefined, session: a.signed_in && a.session?.access_token ? a.session : undefined };
    if (a?.ok === false && typeof a.error === "string") return { ok: false, error: a.error, message: typeof a.message === "string" ? a.message : FAULTS[a.error] ?? FAULT };
    return NETWORK;   // not JSON, or JSON outside the contract: the line says we could not reach the server
  } catch {
    return NETWORK;
  }
}

export const sendCode = (phone: string) => call("send", { phone });
// Story 1586: /otp/verify links the number to the guest's own user on the server and the server then answers is_anonymous false (proved on dev, 16 Nov 2026). The user object kept in the phone's
// storage still says true until the session is read again, so it is read again at once, and the phone's owner mark says a real user holds the phone. A failed read changes nothing.
// Story #1959: a number that already has an account. The server checks the code, signs the guest in as the number's owner and sends back only that session.
// The app sets it, then /otp/claim moves the guest's orders with the guest's own token. A claim that fails leaves them where they were and says so.
export async function verifyCode(phone: string, code: string): Promise<OtpResult> {
  const guest = (await getClient().auth.getSession().catch(() => null))?.data.session?.access_token ?? "";
  const r = await call("verify", { phone, code }, guest);
  if (!r.ok) return r;
  if (r.session) return await becomeOwner(r.session, guest, phone);
  try { await getClient().auth.refreshSession(); claimDevice(window.localStorage, true); } catch { /* the next open reads it */ }
  return r;
}
const NOT_MOVED: OtpResult = { ok: false, error: "claim_failed", message: "You are signed in. Your orders from before did not move to this account. Sign in again to try once more." };
async function becomeOwner(s: Session, guest: string, phone: string): Promise<OtpResult> {
  try { window.localStorage.setItem(GUEST_KEY, "1"); } catch { /* blocked storage */ }   // story #1139: a guest becoming the old account keeps the phone's area and draft
  const { error } = await getClient().auth.setSession(s);
  if (error) return NETWORK;
  const moved = guest ? await call("claim", { guest_token: guest }, s.access_token) : { ok: true as const };
  return moved.ok ? { ok: true, phone } : NOT_MOVED;
}

// Story #1960 (S7): email sign-in with Supabase's own email code. A guest links the email to its own account (the user id stays, so its cart and orders stay).
// An email that already has an account signs in to it, and /otp/claim moves the guest's orders, the same way as a number.
export type EmailMode = "link" | "signin";
const TOO_MANY: OtpResult = { ok: false, error: "too_many_sends", message: "Too many codes. Try again in a few minutes." };
export async function sendEmailCode(email: string): Promise<OtpResult & { mode?: EmailMode }> {
  const auth = getClient().auth;
  try {
    const linked = await auth.updateUser({ email });
    if (!linked.error) return { ok: true, mode: "link" };
    if (linked.error.status === 429) return TOO_MANY;
    if (!/already|exists|registered/i.test(linked.error.message ?? "") && linked.error.code !== "email_exists") return NETWORK;
    const { error } = await auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (!error) return { ok: true, mode: "signin" };
    return error.status === 429 ? TOO_MANY : NETWORK;
  } catch {
    return NETWORK;
  }
}
export async function verifyEmailCode(email: string, code: string, mode: EmailMode, guest: string): Promise<OtpResult> {
  const { data, error } = await getClient().auth.verifyOtp({ email, token: code, type: mode === "link" ? "email_change" : "email" }).catch(() => ({ data: { session: null }, error: { status: 0 } as { status?: number } }));
  if (error) return error.status === 0 ? NETWORK : { ok: false, error: "wrong_code", message: "That code is not right." };
  if (mode === "link" || !data.session) return { ok: true };
  try { window.localStorage.setItem(GUEST_KEY, "1"); } catch { /* blocked storage */ }
  const moved = guest ? await call("claim", { guest_token: guest }, data.session.access_token) : { ok: true as const };
  return moved.ok ? { ok: true } : NOT_MOVED;
}

// The returning customer: Supabase sends and checks its own code, the session becomes the old account's, then the guest's orders move.
export async function sendSignInCode(phone: string): Promise<OtpResult> {
  const { error } = await getClient().auth.signInWithOtp({ phone: toPhone(phone) });
  if (!error) return { ok: true };
  return error.status === 429 ? { ok: false, error: "too_many_sends", message: "Too many codes. Try again in a few minutes." } : NETWORK;
}
export async function finishSignIn(phone: string, code: string, guestToken: string): Promise<OtpResult> {
  try { window.localStorage.setItem(GUEST_KEY, "1"); } catch { /* blocked storage */ }   // story #1139: this flow is a guest becoming the old account, with their orders; the phone keeps the guest's area and draft
  const { data, error } = await getClient().auth.verifyOtp({ phone: toPhone(phone), token: code, type: "sms" });
  if (error || !data.session) return { ok: false, error: "wrong_code", message: "That code is not right." };
  const claimed = await call("claim", { guest_token: guestToken }, data.session.access_token);
  return claimed.ok ? { ok: true, phone } : claimed;
}

// Story #1959: can a code reach a number at all? true or false from the server; null when it could not be asked (then the mobile way is not shown).
export async function readMobileReady(): Promise<boolean | null> {
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/otp/ready`, { method: "POST", headers: { "content-type": "application/json", apikey: import.meta.env.VITE_SUPABASE_ANON_KEY }, body: "{}" });
    const a = await res.json().catch(() => null);
    return typeof a?.ready === "boolean" ? a.ready : null;
  } catch {
    return null;
  }
}
