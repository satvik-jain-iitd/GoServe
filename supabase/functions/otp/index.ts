// Story #339: POST /otp/send and POST /otp/verify. Phone login by a six digit code. Epic #1953: POST /otp/email and /otp/email-signup (email and password).
// TEST DOUBLE: the SMS sender is injected (`sms`). The dev sender, FakeSms, delivers nothing: the code only exists as a hash in `otp_codes`, and a test or the
// owner can read it with the service key. The real sender is one function and one env var (OTP_SMS_PROVIDER), added when the owner picks and clicks the
// provider (docs/product/founder-checklist.md). Until then this endpoint cannot log a real customer in.
// The rules (how many codes for a person, a number, an internet address and a day; 5 tries; 10 minutes; one use) are in the database (20261225190000_safe_doors.sql). On the right code the phone is linked to the CALLER's own user,
// so the user id does not change and the guest orders stay with the account. A phone that already belongs to another user answers phone_in_use.
import { msg91Sender } from "./msg91.ts";
import { withRunLog, writeRunLog } from "../_shared/runlog.ts";
import { withCors } from "../_shared/cors.ts";
import { callerIp, testServer, serverKey, publicKey, keyHeaders } from "../_shared/server.ts";

type Refusal = { ok: false; error: string; message: string };
export type Deps = {
  session: (req: Request) => Promise<string | null>;
  issue: (phone: string, person: string, ip: string | null) => Promise<{ ok: true; code: string; expires_in_s: number } | Refusal>;
  // CR-0052, CR-0066: answers whether a message or a call really left (false: no company is set, so the app says that nothing is sent). by "call": the code is read out on a phone call
  sms: (phone: string, code: string, by: "sms" | "call") => Promise<boolean>;
  check: (phone: string, code: string, person: string, ip: string | null) => Promise<{ ok: true; phone: string } | Refusal>;
  link: (userId: string, phone: string) => Promise<{ ok: true } | Refusal>;
  // story #558, the returning customer: who a token belongs to, and the one database move of a guest's orders to the signed-in account
  identify: (token: string) => Promise<{ id: string; anonymous: boolean } | null>;
  claim: (from: string, to: string) => Promise<{ ok: true; orders: number } | Refusal>;
  // story #1959: can a code reach this number at all (a real sender, or the fixed test code)? The app hides the mobile way when it cannot.
  ready: () => boolean | Promise<boolean>;
  // story #1959: a number that already has an account. Who owns it (a confirmed number; staff flagged), and a session for that owner, made on the server.
  owner: (phone: string) => Promise<{ id: string; staff: boolean } | null>;
  grant: (userId: string, phone: string) => Promise<{ ok: true; session: Session } | Refusal>;
  // reviewer, 6 Dec 2026: put back every grant hold older than 60 seconds (a grant that died), before a route that touches sign-in does anything else
  sweep: () => Promise<void>;
  // epic #1953, the email and password way (customer app only): what the email step shows, may this guest sign up this email now, make the account
  // (email confirmed, as the owner chose "Confirm email" stays on and the free plan has no mail sender), and sign it in
  emailState: (guest: string, email: string) => Promise<{ ok: true; state: "new" | "password" | "google" } | Refusal>;
  signupCheck: (guest: string, email: string) => Promise<{ ok: true } | Refusal>;
  createUser: (email: string, password: string) => Promise<{ ok: true } | Refusal>;
  passwordGrant: (email: string, password: string) => Promise<{ ok: true; session: Session } | Refusal>;
};
export type Session = { access_token: string; refresh_token: string; expires_in: number };
const STATUS: Record<string, number> = { invalid_phone: 400, too_many_sends: 429, too_many_attempts: 429, wrong_code: 422, code_expired: 422, no_code: 422, phone_in_use: 409, sign_in_clash: 409, not_a_customer: 403, not_signed_in: 403, not_a_guest: 409, email_off: 403, too_many_tries: 429, invalid_email: 400, email_other_way: 409, email_in_use: 409, weak_password: 400, same_user: 400, claim_failed: 502 };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
// Indian mobiles are stored as 91 plus the ten digits, in otp_codes and in Supabase Auth (migration 20261027210000_otp.sql).
export const stored = (digits: string) => "91" + digits;
const refuse = (r: Refusal) => json(STATUS[r.error] ?? 422, { ok: false, error: r.error, message: r.message });

export const makeHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const route = new URL(req.url).pathname.split("/").pop();
  if (route === "ready") return json(200, { ok: true, ready: await deps.ready() });   // true or false only: never the code, never which of the two made it true
  if (route !== "send" && route !== "verify" && route !== "claim" && route !== "email" && route !== "email-signup") return json(404, { ok: false, error: "not_found" });
  let b: any;
  try { b = await req.json(); } catch { return json(400, { ok: false, error: "invalid_request" }); }
  if (route === "email" || route === "email-signup") {
    // Epic #1953: the password is never logged, never echoed, never in an error (the run log keeps only the status and the error code).
    try {
      const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
      const me = token ? await deps.identify(token) : null;
      if (!me) return json(401, { ok: false, error: "unauthorized", message: "Sign in first." });
      if (!me.anonymous) return refuse({ ok: false, error: "not_a_guest", message: "You are already signed in." });
      const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
      const pw = b?.password;
      if (route === "email-signup") {
        const bytes = typeof pw === "string" ? new TextEncoder().encode(pw).length : 0;   // bcrypt reads 72 bytes at most
        if (typeof pw !== "string" || pw.length < 8) return refuse({ ok: false, error: "weak_password", message: "Use 8 characters or more." });
        if (bytes > 72) return refuse({ ok: false, error: "weak_password", message: "Use 72 characters or fewer." });
      }
      try { await deps.sweep(); } catch { console.error("otp: putting back stale grant holds failed"); }
      if (route === "email") {
        const s = await deps.emailState(me.id, email);
        return s.ok ? json(200, { ok: true, state: s.state }) : refuse(s);
      }
      const ok = await deps.signupCheck(me.id, email);
      if (!ok.ok) return refuse(ok);
      const made = await deps.createUser(email, pw);   // two at once: the Auth unique email lets one through, the other gets email_in_use
      if (!made.ok) return refuse(made);
      const s = await deps.passwordGrant(email, pw);
      if (!s.ok) return refuse(s);
      return json(200, { ok: true, signed_in: true, session: s.session });   // the app sets it, then /otp/claim moves the guest's orders
    } catch {
      return json(502, { ok: false, error: "otp_unavailable" });
    }
  }
  if (route === "claim") {
    // The old account's session is the caller's; the guest's token is in the body. Both are real, the caller is signed in, the other is a guest.
    try {
      const callerToken = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
      const caller = callerToken ? await deps.identify(callerToken) : null;
      if (!caller) return json(401, { ok: false, error: "unauthorized", message: "Sign in first." });
      if (typeof b?.guest_token !== "string" || b.guest_token.length === 0) return json(400, { ok: false, error: "invalid_request" });
      if (caller.anonymous) return json(403, { ok: false, error: "not_signed_in", message: "Sign in to your account first." });
      const guest = await deps.identify(b.guest_token);
      if (!guest) return json(401, { ok: false, error: "unauthorized", message: "The guest session is not valid." });
      if (!guest.anonymous) return json(409, { ok: false, error: "not_a_guest", message: "Only a guest session can be moved." });
      const moved = await deps.claim(guest.id, caller.id);
      return moved.ok ? json(200, { ok: true, moved: moved.orders }) : refuse(moved);
    } catch {
      return json(502, { ok: false, error: "otp_unavailable" });
    }
  }
  const bad = typeof b?.phone !== "string" || (route === "verify" && !/^[0-9]{6}$/.test(b?.code ?? ""));
  try {
    const user = await deps.session(req);
    if (!user) return json(401, { ok: false, error: "unauthorized", message: "Sign in first." });
    if (bad) return json(400, { ok: false, error: "invalid_request" });
    if (route === "verify") {
      try { await deps.sweep(); } catch { console.error("otp: putting back stale grant holds failed"); }   // never stops the sign-in; the next route sweeps again
    }
    if (route === "send") {
      const issued = await deps.issue(b.phone, user, callerIp(req));
      if (!issued.ok) return refuse(issued);
      let sent = false;
      try { sent = await deps.sms("91" + b.phone, issued.code, b.by === "call" ? "call" : "sms"); } catch { return json(502, { ok: false, error: "sms_unavailable" }); }
      return json(200, { ok: true, expires_in_s: issued.expires_in_s, sent });   // never the code
    }
    const checked = await deps.check(b.phone, b.code, user, callerIp(req));
    if (!checked.ok) return refuse(checked);
    const linked = await deps.link(user, checked.phone);
    if (!linked.ok && linked.error === "phone_in_use") {
      // Story #1959: the code passed and the number is another account's. A guest is signed in as that account here, on the server; anyone else gets
      // phone_in_use as before. The app sets the session, then /otp/claim moves the guest's orders.
      const me = await deps.identify((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
      if (!me?.anonymous) return refuse(linked);
      const owner = await deps.owner(checked.phone);
      if (!owner) return refuse(linked);   // no confirmed owner: the staff line would be false for this person (reviewer, 6 Dec 2026)
      if (owner.staff) return refuse({ ok: false, error: "not_a_customer", message: "This number signs in on a GoServe staff app with Google. Use another number." });
      const s = await deps.grant(owner.id, checked.phone);
      if (!s.ok) return refuse(s);
      return json(200, { ok: true, signed_in: true, phone: checked.phone, session: s.session });
    }
    if (!linked.ok) return refuse(linked);
    return json(200, { ok: true, linked: true, phone: checked.phone, user_id: user });
  } catch {
    return json(502, { ok: false, error: "otp_unavailable" });   // no detail: a database message must never reach an app
  }
};

// The real data sources. The database rules run with the service key; the login is read from the caller's own token; the link is the Auth admin API.
const url = () => Deno.env.get("SUPABASE_URL")!;
const service = () => serverKey();
const rpc = async (fn: string, body: Record<string, unknown>) => {
  const res = await fetch(`${url()}/rest/v1/rpc/${fn}`, { method: "POST", headers: keyHeaders(service()), body: JSON.stringify(body) });
  if (!res.ok) throw new Error("rpc failed");
  const text = await res.text();
  return text ? JSON.parse(text) : null;   // a function that answers nothing (otp_grant_sweep_v1) is not a failure: this line logged one at every sign-in until 24 Dec 2026
};
const identify = async (token: string) => {
  const res = await fetch(`${url()}/auth/v1/user`, { headers: { apikey: publicKey(), authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const u = await res.json();
  return u?.id ? { id: u.id as string, anonymous: u.is_anonymous === true } : null;
};
// Story #1959: a session for the owner of a number, made on the server after the code passed. The password grant needs a password for a moment, so
// otp_grant_begin_v1 saves the account's own hash (a customer's own password, or empty) and sets a one-time one from a random secret of 32 bytes; the
// grant runs; otp_grant_end_v1 puts the saved hash back, also when the grant failed. The account's password state is the same after (reviewer, 6 Dec 2026).
// The secret is never logged and never in the answer. A second grant for the same account while one runs is refused by the database (a true line).
const secret = () => { const b = new Uint8Array(32); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const makeGrant = (f: typeof fetch, base: string, serviceKey: string, anonKey: string) => async (userId: string, phone: string): Promise<{ ok: true; session: Session } | Refusal> => {
  const rpc = (name: string, body: Record<string, unknown>) =>
    f(`${base}/rest/v1/rpc/${name}`, { method: "POST", headers: keyHeaders(serviceKey), body: JSON.stringify(body) });
  const clash: Refusal = { ok: false, error: "sign_in_clash", message: "Another sign-in for this number is in progress. Try again." };
  const pw = secret();
  // Once begin was sent, end runs unless begin clearly said "another grant is running" (reviewer, 6 Dec 2026): an answer that could not be read may come
  // after the database changed. ponytail: if that unreadable answer was really a refusal, end puts back the other grant's hold early and that grant gets
  // the clash line (a retry works); the customer's own password is never lost.
  let began: unknown;
  try {
    const res = await rpc("otp_grant_begin_v1", { p_user: userId, p_secret: pw });
    if (!res.ok) throw new Error("grant failed");
    began = await res.json();
  } catch (e) {
    try { await rpc("otp_grant_end_v1", { p_user: userId }); } catch { console.error("otp grant: putting the saved password back failed"); }
    throw e;
  }
  if (began !== true) return clash;
  try {
    const res = await f(`${base}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: anonKey, "content-type": "application/json" }, body: JSON.stringify({ phone, password: pw }) });
    const a = res.ok ? await res.json() : null;
    if (!a?.access_token || !a?.refresh_token) return clash;
    return { ok: true, session: { access_token: a.access_token, refresh_token: a.refresh_token, expires_in: a.expires_in } };
  } finally {
    // A failed put-back is safe: the secret was never disclosed, and the next grant for the account takes the hold over and puts the saved hash back.
    try { await rpc("otp_grant_end_v1", { p_user: userId }); } catch { console.error("otp grant: putting the saved password back failed"); }
  }
};

// Story #1959: the mobile way is ready when a real sender is set (OTP_SMS_PROVIDER) or the fixed test code is (OTP_FIXED_CODE, six digits).
const SIX = /^[0-9]{6}$/;
export const mobileReady = (env: { OTP_SMS_PROVIDER?: string; OTP_FIXED_CODE?: string }) => !!env.OTP_SMS_PROVIDER || SIX.test(env.OTP_FIXED_CODE ?? "");
// 24 Dec (system design review): the code everybody knows opened any account on any server. Now it opens every number only on the test server and a developer's machine. On the live server it
// opens the numbers listed in OTP_TEST_NUMBERS (ten digits, with commas: ours, and the one the app shops use for their check), and none at all once real customers are on
// (settings live_customers). A listed number keeps the fixed code beside a real sender and gets no text (owner, 1 Jan 2027). When the switch cannot be read, the answer is no.
export type FixedEnv = { url?: string; code?: string; numbers?: string };
export const fixedOpens = (e: FixedEnv, phone: string, liveCustomers: boolean): boolean =>
  SIX.test(e.code ?? "") && /^[6-9][0-9]{9}$/.test(phone) && (testServer(e.url) || (!liveCustomers && (e.numbers ?? "").split(",").map((n) => n.trim()).includes(phone)));
const live: Deps = {
  ready: () => mobileReady({ OTP_SMS_PROVIDER: Deno.env.get("OTP_SMS_PROVIDER"), OTP_FIXED_CODE: Deno.env.get("OTP_FIXED_CODE") }),
  identify,
  owner: async (phone) => { const o = await rpc("otp_phone_owner_v2", { p_phone: phone }); return o?.id ? { id: o.id, staff: o.staff === true } : null; },
  grant: (id, phone) => makeGrant(fetch, url(), service(), publicKey())(id, phone),
  sweep: async () => { await rpc("otp_grant_sweep_v1", {}); },
  emailState: (guest, email) => rpc("email_state_v1", { p_guest: guest, p_email: email }),
  signupCheck: (guest, email) => rpc("email_signup_check_v1", { p_guest: guest, p_email: email }),
  createUser: async (email, password) => {
    const res = await fetch(`${url()}/auth/v1/admin/users`, { method: "POST", headers: keyHeaders(service()), body: JSON.stringify({ email, password, email_confirm: true }) });
    if (res.ok) return { ok: true };
    if (/email_exists|already been registered/.test(await res.text())) return { ok: false, error: "email_in_use", message: "This email already has a GoServe account. Enter its password." };
    throw new Error("create failed");   // no body: it could echo the request
  },
  passwordGrant: async (email, password) => {
    const res = await fetch(`${url()}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: publicKey(), "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    const a = res.ok ? await res.json() : null;
    if (!a?.access_token || !a?.refresh_token) throw new Error("grant failed");
    return { ok: true, session: { access_token: a.access_token, refresh_token: a.refresh_token, expires_in: a.expires_in } };
  },
  claim: (from, to) => rpc("claim_guest_orders_v2", { p_from: from, p_to: to }),
  session: async (req) => {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    return token ? ((await identify(token))?.id ?? null) : null;
  },
  issue: (phone, person, ip) => rpc("otp_send_v3", { p_phone: phone, p_person: person, p_ip: ip }),
  // MSG91 when OTP_SMS_PROVIDER=msg91; else nothing is sent (msg91.ts).
  sms: msg91Sender(),
  check: (phone, code, person, ip) => rpc("otp_verify_v3", { p_phone: phone, p_code: code, p_person: person, p_ip: ip }),
  link: async (userId, phone) => {
    const res = await fetch(`${url()}/auth/v1/admin/users/${userId}`, { method: "PUT", headers: keyHeaders(service()), body: JSON.stringify({ phone, phone_confirm: true }) });
    if (res.ok) return { ok: true };
    if ((await res.text()).includes("users_phone_key")) return { ok: false, error: "phone_in_use", message: "This number already has a GoServe account." };
    throw new Error("link failed");
  },
};
// Story #665 (owner, 28 Oct): until an SMS provider is clicked, the code is fixed (OTP_FIXED_CODE, six digits), for the numbers fixedOpens lets in. `issue` and `sms` are untouched, so the
// send rules still hold. Any other code, and any other number, still goes to the database.
export const withFixedCode = (deps: Deps, env: () => FixedEnv, liveCustomers: () => Promise<boolean>): Deps => {
  const opens = async (e: FixedEnv, phone: string) => fixedOpens(e, phone, testServer(e.url) ? false : await liveCustomers().catch(() => true));
  return {
    ...deps,
    check: async (phone, code, person, ip) => {
      const e = env();
      return code === e.code && await opens(e, phone) ? { ok: true as const, phone: stored(phone) } : await deps.check(phone, code, person, ip);
    },
    // A number the fixed code opens gets no text: nobody waits for it, and it may be a stranger's. `phone` is the stored form, 91 and ten digits. The test server texts as before.
    sms: async (phone, code, by) => {
      const e = env();
      return !testServer(e.url) && await opens(e, phone.slice(2)) ? false : await deps.sms(phone, code, by);
    },
  };
};
const liveCustomers = async () => {
  const res = await fetch(`${url()}/rest/v1/settings?select=value&name=eq.live_customers&limit=1`, { headers: keyHeaders(service(), false) });
  if (!res.ok) throw new Error("read failed");
  return (await res.json())[0]?.value === true;
};
// The env is read when a code is checked, not at import: the test run has no env permission.
const fixedEnv = (): FixedEnv => ({ url: Deno.env.get("SUPABASE_URL"), code: Deno.env.get("OTP_FIXED_CODE"), numbers: Deno.env.get("OTP_TEST_NUMBERS") });
const liveWithFixed: Deps = withFixedCode(live, fixedEnv, liveCustomers);
export const handler = withCors(withRunLog("otp", makeHandler(liveWithFixed), writeRunLog));   // story #356: one run_log row per call

if (import.meta.main) Deno.serve(handler);
