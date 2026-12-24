// Sign in with Google (story S-M1, ADR-016). The Google identity is linked to the anonymous user, so the session id stays the same.
import { reloadPage } from "./back";
import type { SupabaseClient } from "@supabase/supabase-js";

type UserLike = { is_anonymous?: boolean; email?: string; user_metadata?: Record<string, unknown> } | null | undefined;

export const signedInName = (u: UserLike): string | null =>
  !u || u.is_anonymous ? null : (u.user_metadata?.full_name as string | undefined) || (u.user_metadata?.name as string | undefined) || u.email || null;

/** Story #1134: who is signed in, read from the session the app already holds in storage (no call), so a banner can say it on the first paint. Null when nobody real is signed in. */
export function cachedSignedInName(store: Pick<Storage, "getItem" | "key" | "length"> = window.localStorage): string | null {
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && /^sb-.*-auth-token$/.test(k)) return signedInName(JSON.parse(store.getItem(k) ?? "null")?.user);
    }
  } catch { /* blocked storage or a broken value: the banner waits for the call as before */ }
  return null;
}

// The first name from the Google profile (story 527), or null while the user is still anonymous.
export const givenNameOf = (u: UserLike): string | null => {
  if (!u || u.is_anonymous) return null;
  const m = u.user_metadata;
  return ((m?.given_name as string | undefined) || ((m?.full_name as string | undefined) || (m?.name as string | undefined) || "").trim().split(/\s+/)[0]) || null;
};

// Returns null on success (the browser goes to Google), or a plain message.
// "link" (the customer app) keeps the anonymous user, so the session id stays. "signin" (kitchen, rider, ops; story S-M5) becomes the Google user
// that may already exist, because linking fails when that Google account belongs to another user.
type AuthLike = Pick<SupabaseClient["auth"], "linkIdentity"> & Partial<Pick<SupabaseClient["auth"], "signInWithOAuth">>;
export async function linkGoogle(client: { auth: AuthLike }, redirectTo: string, mode: "link" | "signin" = "link"): Promise<string | null> {
  // Story #842: GoTrue builds the return as redirectTo + "#" + tokens. A kept "#" (supabase-js leaves one after a return) makes "##access_token" and the sign-in is lost.
  // Signing in shows Google's account chooser, so the person can pick another account after a sign out. Linking keeps the account the person already chose.
  const options = { redirectTo: redirectTo.split("#")[0], ...(mode === "signin" ? { queryParams: { prompt: "select_account" } } : {}) };
  const args = { provider: "google" as const, options };
  const { error } = mode === "signin" ? await client.auth.signInWithOAuth!(args) : await client.auth.linkIdentity(args);
  return error ? "Could not start Google sign-in. Try again." : null;
}

// A failed link comes back with ?error_description=... (or in the hash). Show it once, then clear it from the address.
export const authErrorFrom = (search: string, hash: string): string | null =>
  new URLSearchParams(search).get("error_description") ?? new URLSearchParams(hash.replace(/^#/, "")).get("error_description");

// Story #635: a Google identity that is already on another user is not shown as an error: say so kindly and sign in to that user.
// Any other failure gets our own line. The auth server's words never reach the screen.
export const ALREADY_IN_USE = "This Google account is already in use. Signing you in.";
export function friendlyAuth(search: string, hash: string): { message: string; signIn: boolean } | null {
  const q = new URLSearchParams(search), h = new URLSearchParams(hash.replace(/^#/, ""));
  const desc = q.get("error_description") ?? h.get("error_description"), code = q.get("error_code") ?? h.get("error_code");
  if (desc === null && code === null) return null;
  if (code === "identity_already_exists" || /already linked/i.test(desc ?? "")) return { message: ALREADY_IN_USE, signIn: true };
  return { message: "Could not sign in with Google. Try again.", signIn: false };
}

// Back from Google the app opens the screen the tap came from. Story #801: the welcome screen (O0, story #667) shows the same button to a
// first-time customer, and they came for the menu, not for an empty account page, so every caller says where it is and the default is the menu.
export type ReturnScreen = "account" | "menu";
const RETURN = "gs-return", TRIED = "gs-signin-tried";
export const rememberReturn = (to: ReturnScreen): void => { try { window.sessionStorage.setItem(RETURN, to); } catch { /* the menu opens */ } };
export const takeReturn = (): boolean => { try { const v = window.sessionStorage.getItem(RETURN) === "account"; window.sessionStorage.removeItem(RETURN); return v; } catch { return false; } };
// One automatic sign in per tap: if Google comes back with the same error after it, the line stays and nothing loops.
export const takeTried = (): boolean => { try { const v = window.sessionStorage.getItem(TRIED) === "1"; window.sessionStorage.removeItem(TRIED); return v; } catch { return false; } };
export const markTried = (): void => { try { window.sessionStorage.setItem(TRIED, "1"); } catch { /* no loop guard: one try per page load below */ } };

// Epic 1986, W6 (ADR-029): in the Play app Google refuses its sign-in page inside a WebView, so Android's own account sheet (Credential Manager) gives an
// ID token through the bridge, with the raw nonce whose hash Google signed. The answer is "token nonce", "cancelled" (the sheet was closed), a cause word (noaccount, noservices, failed), or nothing.
// The token is linked to the guest user, as the browser's link does; then the app opens again, as a return from Google does (the remembered screen).
type IdTokenAuth = Partial<Pick<SupabaseClient["auth"], "linkIdentity" | "signInWithIdToken">>;
// Review of W6: one sign-in at a time; a second tap while the sheet is open gets the same result. The way out ("your mobile number") only where that button is.
let inFlight: Promise<string | null> | null = null;
export function googleInApp(client: { auth: IdTokenAuth }, mode: "link" | "signin", ask: () => Promise<string | null>, reload: () => void = () => reloadPage(), orMobile = false): Promise<string | null> {
  return (inFlight ??= googleOnce(client, mode, ask, reload, orMobile ? " Continue with your mobile number instead." : "").finally(() => { inFlight = null; }));
}
async function googleOnce(client: { auth: IdTokenAuth }, mode: "link" | "signin", ask: () => Promise<string | null>, reload: () => void, way: string): Promise<string | null> {
  const fail = "Could not sign in with Google. Try again.";
  const got = await ask();
  if (got === "cancelled") return null;
  // Review of W6 (rule 20): the true cause, and the way out. Phone number sign-in is the way out where Google cannot work. No network is said before the ask (SignIn).
  if (got === "noaccount") return `There is no Google account on this phone.${way}`;
  if (got === "noservices") return `Google sign-in does not work on this phone.${way}`;
  const [token, nonce, extra] = (got ?? "").split(" ");
  if (!token || !nonce || extra !== undefined) return fail;
  const creds = { provider: "google" as const, token, nonce };
  try {
    let { error } = mode === "signin" ? await client.auth.signInWithIdToken!(creds) : await client.auth.linkIdentity!(creds);
    if (error && mode === "link" && (error.code === "identity_already_exists" || /already linked/i.test(error.message))) ({ error } = await client.auth.signInWithIdToken!(creds));   // story 635: that Google account is another user's: this phone becomes it
    if (error) return fail;
  } catch { return fail; }
  reload();
  return null;
}
