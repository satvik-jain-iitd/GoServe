// Story #551: the phone code at checkout. /otp/send and /otp/verify link the number to the guest's own user; a number that belongs to someone else
// (phone_in_use) can sign in with Supabase's own phone sign-in, and /otp/claim then moves the guest's orders to that account (story #558).
// The words of a refusal are the server's (the contract's). A server fault with an error word but no message gets our line for that word (story #786); only a lost network, or an answer that is not JSON, gets the network line.
import { getClient } from "./supabase";
import { claimDevice, GUEST_KEY, startOver, wasSignedIn } from "./deviceOwner";

type Session = { access_token: string; refresh_token: string };
export type OtpResult = { ok: true; phone?: string; user?: string; session?: Session; sent?: boolean } | { ok: false; error: string; message: string };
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

// Epic #1953: every call to the otp function goes through here, so no route can leave out what the gateway checks (verify_jwt is on: no "Bearer <JWT>", 401).
// The token is the one asked for, else the phone's session (the function reads who is asking), else the anon key (only /otp/ready asks nothing of the caller).
async function otpFetch(route: string, body: object, token?: string): Promise<Response> {
  const t = token || (await getClient().auth.getSession().catch(() => null))?.data.session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY;
  return fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/otp/${route}`, {
    method: "POST", headers: { "content-type": "application/json", apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, authorization: `Bearer ${t}` }, body: JSON.stringify(body),
  });
}

async function call(route: "send" | "verify" | "claim" | "email-signup", body: object, token?: string): Promise<OtpResult> {
  try {
    const res = await otpFetch(route, body, token);
    const a = await res.json().catch(() => null);
    if (res.ok && a?.ok) return { ok: true, phone: typeof a.phone === "string" ? a.phone : undefined, user: typeof a.user_id === "string" ? a.user_id : undefined, session: a.signed_in && a.session?.access_token ? a.session : undefined, sent: typeof a.sent === "boolean" ? a.sent : undefined };
    if (a?.ok === false && typeof a.error === "string") return { ok: false, error: a.error, message: typeof a.message === "string" ? a.message : FAULTS[a.error] ?? FAULT };
    return NETWORK;   // not JSON, or JSON outside the contract: the line says we could not reach the server
  } catch {
    return NETWORK;
  }
}

// A guest who signs in is the same person and keeps the bag and the place. A phone whose real owner lost the login is not a guest's: whoever signs in next gets nothing of theirs.
const keepAsGuest = () => { try { if (!wasSignedIn()) window.localStorage.setItem(GUEST_KEY, "1"); } catch { /* blocked storage */ } };
// CR-0066: by a phone call when the SMS did not come. CR-0052: `sent` false says that no SMS company is set yet, so nothing was sent (the test code is asked for).
export const sendCode = (phone: string, byCall = false) => call("send", byCall ? { phone, by: "call" } : { phone });
// Story 1586: /otp/verify links the number to the guest's own user on the server and the server then answers is_anonymous false (proved on dev, 16 Nov 2026). The user object kept in the phone's
// storage still says true until the session is read again, so it is read again at once, and the phone's owner mark says a real user holds the phone. A failed read changes nothing.
// Story #1959: a number that already has an account. The server checks the code, signs the guest in as the number's owner and sends back only that session.
// The app sets it, then /otp/claim moves the guest's orders with the guest's own token. A claim that fails leaves them where they were and says so.
export async function verifyCode(phone: string, code: string): Promise<OtpResult> {
  const guest = (await getClient().auth.getSession().catch(() => null))?.data.session?.access_token ?? "";
  const r = await call("verify", { phone, code }, guest);
  if (!r.ok) return r;
  if (r.session) return await becomeOwner(r.session, guest, phone);
  try { await getClient().auth.refreshSession(); } catch { /* the next open reads it */ }
  if (claimDevice(window.localStorage, true, r.user)) startOver();   // another person than the one who held this phone: the screens still hold that one's address and bag
  return r;
}
const NOT_MOVED: OtpResult = { ok: false, error: "claim_failed", message: "You are signed in. Your orders from before did not move to this account. Sign in again to try once more." };
async function becomeOwner(s: Session, guest: string, phone?: string): Promise<OtpResult> {
  keepAsGuest();   // story #1139: a guest becoming the old account keeps the phone's area and draft
  const { error } = await getClient().auth.setSession(s);
  if (error) return NETWORK;
  const moved = guest ? await call("claim", { guest_token: guest }, s.access_token) : { ok: true as const };
  return moved.ok ? { ok: true, phone } : NOT_MOVED;
}

// Epic #1953, the email and password way (customer app only, owner, 6 Dec 2026). /otp/email says what the email step shows; a new email sets a password and
// /otp/email-signup makes the account and sends back its session; an email with a password signs in with Supabase's own password sign-in. Then /otp/claim
// moves the guest's orders with the guest's own token, the same way as a number. The password is sent only to those two places, never stored by the app.
export type EmailState = "new" | "password" | "google";
export async function emailState(email: string): Promise<{ ok: true; state: EmailState } | { ok: false; error: string; message: string }> {
  try {
    const res = await otpFetch("email", { email });
    const a = await res.json().catch(() => null);
    if (res.ok && a?.ok && ["new", "password", "google"].includes(a.state)) return { ok: true, state: a.state };
    if (a?.ok === false && typeof a.error === "string") return { ok: false, error: a.error, message: typeof a.message === "string" ? a.message : FAULTS[a.error] ?? FAULT };
    return NETWORK as { ok: false; error: string; message: string };
  } catch {
    return NETWORK as { ok: false; error: string; message: string };
  }
}
export async function emailSignUp(email: string, password: string): Promise<OtpResult> {
  const guest = (await getClient().auth.getSession().catch(() => null))?.data.session?.access_token ?? "";
  const r = await call("email-signup", { email, password }, guest);
  if (!r.ok) return r;
  return r.session ? await becomeOwner(r.session, guest) : NETWORK;
}
const WRONG_PASSWORD: OtpResult = { ok: false, error: "wrong_password", message: "Wrong password. Forgot it? Change email or use another way." };
export async function emailSignIn(email: string, password: string): Promise<OtpResult> {
  const guest = (await getClient().auth.getSession().catch(() => null))?.data.session?.access_token ?? "";
  keepAsGuest();   // story #1139: the phone keeps the guest's area and draft
  const { data, error } = await getClient().auth.signInWithPassword({ email, password }).catch(() => ({ data: { session: null }, error: { status: 0 } as { status?: number } }));
  if (error) return error.status === 400 ? WRONG_PASSWORD : error.status === 429 ? { ok: false, error: "too_many_tries", message: "Too many tries. Wait a few minutes, or use another way." } : NETWORK;
  if (!data.session) return NETWORK;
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
  keepAsGuest();   // story #1139: this flow is a guest becoming the old account, with their orders; the phone keeps the guest's area and draft
  const { data, error } = await getClient().auth.verifyOtp({ phone: toPhone(phone), token: code, type: "sms" });
  if (error || !data.session) return { ok: false, error: "wrong_code", message: "That code is not right." };
  const claimed = await call("claim", { guest_token: guestToken }, data.session.access_token);
  return claimed.ok ? { ok: true, phone } : claimed;
}

// Story #1959: can a code reach a number at all? true or false from the server; null when it could not be asked (then the mobile way is not shown).
export async function readMobileReady(): Promise<boolean | null> {
  try {
    const res = await otpFetch("ready", {});
    const a = await res.json().catch(() => null);
    return typeof a?.ready === "boolean" ? a.ready : null;
  } catch {
    return null;
  }
}
