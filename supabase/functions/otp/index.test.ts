// Story #339: POST /otp/send and POST /otp/verify, built with a TEST DOUBLE for the SMS sender until the owner clicks the provider.
// The rules (3 sends in 10 minutes, 5 tries, 10 minutes, one use) are in the database (scripts/test_otp.py); this handler checks the request, sends the
// code through an injected sender, and on the right code links the phone to the caller's own user, so the guest orders stay with the account.
import { assertEquals } from "jsr:@std/assert@1";
import { makeGrant, makeHandler, mobileReady, fixedOpens, withFixedCode, type Deps } from "./index.ts";

const sent: unknown[][] = [];
const linked: unknown[][] = [];
const claimed: unknown[][] = [];
const deps = (o: Partial<Deps> = {}): Deps => ({
  session: async (req) => (req.headers.get("authorization") ? "u1" : null),
  issue: async () => ({ ok: true, code: "482913", expires_in_s: 600 }),
  sms: async (...a) => { sent.push(a); return true; },
  check: async () => ({ ok: true, phone: "919876543210" }),
  link: async (...a) => { linked.push(a); return { ok: true }; },
  identify: async (token) => (token === "guest-tok" ? { id: "g1", anonymous: true } : token === "old-tok" ? { id: "u-old", anonymous: false } : null),
  claim: async (...a) => { claimed.push(a); return { ok: true, orders: 2 }; }, ready: () => false,
  owner: async () => null, grant: async () => ({ ok: false, error: "no", message: "m" }), sweep: async () => {},
  emailState: async () => ({ ok: true, state: "new" }), signupCheck: async () => ({ ok: true }), createUser: async () => ({ ok: true }),
  passwordGrant: async () => ({ ok: true, session: SESSION }), ...o,
});
const post = (h: ReturnType<typeof makeHandler>, route: string, b: unknown, opts: { token?: string | null; method?: string } = {}) =>
  h(new Request(`https://x.test/otp/${route}`, { method: opts.method ?? "POST", headers: { "content-type": "application/json", ...(opts.token === null ? {} : { authorization: `Bearer ${opts.token ?? "t"}` }) }, body: (opts.method ?? "POST") === "POST" ? JSON.stringify(b) : undefined }));

Deno.test("send: the code goes to the sender, never into the answer", async () => {
  sent.length = 0;
  const res = await post(makeHandler(deps()), "send", { phone: "9876543210" });
  const text = await res.text();
  assertEquals(res.status, 200);
  assertEquals(JSON.parse(text), { ok: true, expires_in_s: 600, sent: true });
  assertEquals(text.includes("482913"), false);
  assertEquals(sent, [["919876543210", "482913", "sms"]]);
});

Deno.test("send: says when nothing was sent, and passes on that a call was asked for (CR-0052, CR-0066)", async () => {
  sent.length = 0;
  const no = await post(makeHandler(deps({ sms: async () => false })), "send", { phone: "9876543210" });
  assertEquals(await no.json(), { ok: true, expires_in_s: 600, sent: false });
  await post(makeHandler(deps()), "send", { phone: "9876543210", by: "call" });
  await post(makeHandler(deps()), "send", { phone: "9876543210", by: "pigeon" });
  assertEquals(sent.map((s) => s[2]), ["call", "sms"]);
});

Deno.test("send: each refusal has its status and the sender is not called", async () => {
  sent.length = 0;
  for (const [error, status] of [["invalid_phone", 400], ["too_many_sends", 429]] as const) {
    const res = await post(makeHandler(deps({ issue: async () => ({ ok: false, error, message: "m" }) })), "send", { phone: "9876543210" });
    assertEquals([error, res.status, (await res.json()).error], [error, status, error]);
  }
  assertEquals(sent.length, 0);
});

Deno.test("send: a sender that fails answers 502 sms_unavailable and no detail leaks", async () => {
  const res = await post(makeHandler(deps({ sms: () => Promise.reject(new Error("api-key=secret")) })), "send", { phone: "9876543210" });
  assertEquals([res.status, await res.json()], [502, { ok: false, error: "sms_unavailable" }]);
});

Deno.test("verify: the right code links the phone to the caller's own user (so the guest orders stay) and answers 200", async () => {
  linked.length = 0;
  const res = await post(makeHandler(deps()), "verify", { phone: "9876543210", code: "482913" });
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { ok: true, linked: true, phone: "919876543210", user_id: "u1" });
  assertEquals(linked, [["u1", "919876543210"]]);
});

Deno.test("verify: a wrong, old or missing code is 422, too many tries is 429, and nothing is linked", async () => {
  linked.length = 0;
  for (const [error, status] of [["wrong_code", 422], ["code_expired", 422], ["no_code", 422], ["too_many_attempts", 429]] as const) {
    const res = await post(makeHandler(deps({ check: async () => ({ ok: false, error, message: "m" }) })), "verify", { phone: "9876543210", code: "000000" });
    assertEquals([error, res.status, (await res.json()).error], [error, status, error]);
  }
  assertEquals(linked.length, 0);
});

Deno.test("verify: a phone that already belongs to another user is 409 phone_in_use (a returning customer on a new phone needs the real provider)", async () => {
  const res = await post(makeHandler(deps({ link: async () => ({ ok: false, error: "phone_in_use", message: "m" }) })), "verify", { phone: "9876543210", code: "482913" });
  assertEquals([res.status, (await res.json()).error], [409, "phone_in_use"]);
});

Deno.test("no login is 401 on both routes and nothing is asked of the database", async () => {
  for (const route of ["send", "verify"]) {
    const res = await post(makeHandler(deps()), route, { phone: "9876543210", code: "482913" }, { token: null });
    assertEquals([route, res.status, (await res.json()).error], [route, 401, "unauthorized"]);
  }
});

Deno.test("a malformed request is 400 invalid_request: a missing phone, a code that is not six digits, not JSON, an unknown route", async () => {
  const h = makeHandler(deps());
  for (const [route, b] of [["send", {}], ["send", { phone: 9876543210 }], ["verify", { phone: "9876543210" }], ["verify", { phone: "9876543210", code: "12345" }], ["verify", { phone: "9876543210", code: "12345a" }]] as const) {
    const res = await post(h, route, b);
    assertEquals([route, res.status, (await res.json()).error], [route, 400, "invalid_request"]);
  }
  assertEquals((await h(new Request("https://x.test/otp/send", { method: "POST", headers: { authorization: "Bearer t" }, body: "{nope" }))).status, 400);
  assertEquals((await post(h, "other", {})).status, 404);
});

Deno.test("when the database fails the answer is 502 otp_unavailable and no detail leaks", async () => {
  const res = await post(makeHandler(deps({ check: () => Promise.reject(new Error("password=secret")) })), "verify", { phone: "9876543210", code: "482913" });
  assertEquals([res.status, await res.json()], [502, { ok: false, error: "otp_unavailable" }]);
});

Deno.test("anything but POST is 405", async () => {
  const res = await post(makeHandler(deps()), "send", null, { method: "GET" });
  assertEquals([res.status, res.headers.get("allow")], [405, "POST"]);
});

Deno.test("claim: a returning customer signed in with the old account moves the guest's orders over (story #558)", async () => {
  claimed.length = 0;
  const res = await post(makeHandler(deps()), "claim", { guest_token: "guest-tok" }, { token: "old-tok" });
  assertEquals([res.status, await res.json()], [200, { ok: true, moved: 2 }]);
  assertEquals(claimed, [["g1", "u-old"]]);
});

Deno.test("claim: both tokens must be real, the caller must be signed in (not a guest) and the other one must be a guest; nothing is moved otherwise", async () => {
  claimed.length = 0;
  const h = makeHandler(deps());
  assertEquals((await post(h, "claim", { guest_token: "guest-tok" }, { token: null })).status, 401);
  assertEquals((await post(h, "claim", { guest_token: "guest-tok" }, { token: "bad-tok" })).status, 401);
  assertEquals((await post(h, "claim", { guest_token: "bad-tok" }, { token: "old-tok" })).status, 401);
  const asGuest = await post(h, "claim", { guest_token: "guest-tok" }, { token: "guest-tok" });
  assertEquals([asGuest.status, (await asGuest.json()).error], [403, "not_signed_in"]);
  const notGuest = await post(h, "claim", { guest_token: "old-tok" }, { token: "old-tok" });
  assertEquals(notGuest.status, 409);
  assertEquals((await post(h, "claim", {}, { token: "old-tok" })).status, 400);
  assertEquals(claimed.length, 0);
});

Deno.test("claim: a refusal from the database keeps its code, and a failure is 502 with no detail", async () => {
  const refused = await post(makeHandler(deps({ claim: async () => ({ ok: false, error: "claim_failed", message: "m" }) })), "claim", { guest_token: "guest-tok" }, { token: "old-tok" });
  assertEquals([refused.status, (await refused.json()).error], [502, "claim_failed"]);
  const dead = await post(makeHandler(deps({ claim: () => Promise.reject(new Error("password=secret")) })), "claim", { guest_token: "guest-tok" }, { token: "old-tok" });
  assertEquals([dead.status, await dead.json()], [502, { ok: false, error: "otp_unavailable" }]);
});

// Story #665: until the owner clicks an SMS provider the code is fixed (env OTP_FIXED_CODE). The send rules still run; only `check` accepts the fixed code.
// 24 Dec (system design review): the code everybody knows opens every number only on the test server; on the live one only the listed numbers, and none once real customers are on.
const LIVE = "https://live.supabase.co", TEST = "http://127.0.0.1:54321", N1 = "9876543210", N2 = "9876500000";
const refusing = (asked: unknown[][] = []) => deps({ check: async (...a) => { asked.push(a); return { ok: false, error: "wrong_code", message: "That code is not right." }; } });
Deno.test("fixed code: on the test server it opens any number without the database; a wrong code still reaches it", async () => {
  const asked: unknown[][] = [];
  const fixed = withFixedCode(refusing(asked), () => ({ url: TEST, code: "123456" }), async () => true);
  assertEquals(await fixed.check(N1, "123456", "u1", null), { ok: true, phone: "919876543210" });   // story #802a: the same form the database and Supabase Auth store
  assertEquals(asked.length, 0);
  assertEquals((await fixed.check(N1, "654321", "u1", "1.2.3.4")).ok, false);
  assertEquals(asked, [[N1, "654321", "u1", "1.2.3.4"]]);
});

Deno.test("fixed code: on the live server only a listed number, never with live customers or a switch that cannot be read", async () => {
  const opens = (e: object, live: () => Promise<boolean>, n: string) => withFixedCode(refusing(), () => ({ url: LIVE, code: "123456", numbers: ` ${N1}, 9000000001`, ...e }), live).check(n, "123456", "u1", null).then((r) => r.ok);
  const off = async () => false;
  assertEquals(await opens({}, off, N1), true);
  assertEquals(await opens({}, off, N2), false);
  assertEquals(await opens({ numbers: undefined }, off, N1), false);
  assertEquals(await opens({}, async () => true, N1), false);
  assertEquals(await opens({}, () => Promise.reject(new Error("down")), N1), false);
  assertEquals(await opens({ sender: "msg91" }, off, N1), true);   // owner, 1 Jan 2027: our test number and the app shop's keep working beside real texts
  assertEquals(await opens({ sender: "msg91" }, off, N2), false);
});

Deno.test("fixed code: no text goes to a number the fixed code opens; every other number gets its text", async () => {
  const texted: string[] = [];
  const base = deps({ sms: async (phone) => { texted.push(phone); return true; } });
  const on = (live: boolean) => withFixedCode(base, () => ({ url: LIVE, code: "123456", numbers: N1, sender: "msg91" }), async () => live);
  assertEquals(await on(false).sms("91" + N1, "482913", "sms"), false);
  assertEquals(await on(false).sms("91" + N1, "482913", "call"), false);
  assertEquals(await on(false).sms("91" + N2, "482913", "sms"), true);
  assertEquals(await on(true).sms("91" + N1, "482913", "sms"), true);   // real customers on: the test way is off, the number is a number like any other
  assertEquals(texted, ["91" + N2, "91" + N1]);
});

Deno.test("fixed code: issue is untouched, so the send rules hold", async () => {
  const fixed = withFixedCode(deps({ issue: async () => ({ ok: false, error: "too_many_sends", message: "m" }) }), () => ({ url: TEST, code: "123456" }), async () => false);
  assertEquals((await fixed.issue(N1, "u1", null)).ok, false);
});

Deno.test("fixed code: none set, or not six digits, changes nothing; it is only for a valid Indian mobile", () => {
  for (const code of [undefined, "", "12345", "1234567", "abcdef"]) assertEquals(fixedOpens({ url: TEST, code }, N1, false), false, String(code));
  for (const p of ["5876543210", "987654321", "98765432100", "abcdefghij"]) assertEquals(fixedOpens({ url: TEST, code: "123456" }, p, false), false, p);
});

Deno.test("fixed code: a handler with it signs a number in on 123456", async () => {
  linked.length = 0;
  const res = await post(makeHandler(withFixedCode(refusing(), () => ({ url: TEST, code: "123456" }), async () => false)), "verify", { phone: N1, code: "123456" });
  assertEquals(res.status, 200);
  assertEquals(linked.length, 1);
});

Deno.test("send and verify: the database hears who asks and from which internet address, so it can set a ceiling", async () => {
  const seen: unknown[][] = [];
  const h = makeHandler(deps({ issue: async (...a) => { seen.push(a); return { ok: true, code: "482913", expires_in_s: 600 }; }, check: async (...a) => { seen.push(a); return { ok: false, error: "wrong_code", message: "m" }; } }));
  const ask = (route: string, ip: string | null) => h(new Request(`https://x.test/otp/${route}`, { method: "POST", headers: { authorization: "Bearer t", ...(ip ? { "x-forwarded-for": ip } : {}) }, body: JSON.stringify({ phone: N1, code: "111111" }) }));
  await ask("send", "49.36.1.2, 10.0.0.1"); await ask("verify", "2409:4050::1"); await ask("send", "<script>"); await ask("send", null);
  assertEquals(seen.map((a) => a.slice(-1)[0]), ["49.36.1.2", "2409:4050::1", null, null]);
  assertEquals(seen.every((a) => typeof a.at(-2) === "string"), true);
});

// Story #1959 (S6 of epic #1953): the app asks if the mobile way can deliver a code. The answer is true or false, never the code, never the reason.
Deno.test("ready: answers true or false with no digits in it, and needs no login", async () => {
  for (const r of [true, false]) {
    const res = await post(makeHandler(deps({ ready: () => r })), "ready", {}, { token: null });
    const text = await res.text();
    assertEquals(res.status, 200);
    assertEquals(JSON.parse(text), { ok: true, ready: r });
    assertEquals(/[0-9]/.test(text), false);
  }
});

Deno.test("ready: true with a real sender or a six digit fixed code, false with neither", () => {
  assertEquals(mobileReady({}), false);
  assertEquals(mobileReady({ OTP_FIXED_CODE: "12345" }), false);
  assertEquals(mobileReady({ OTP_FIXED_CODE: "123456" }), true);
  assertEquals(mobileReady({ OTP_SMS_PROVIDER: "msg91" }), true);
});

// Story #1959 (S6 of epic #1953): a number that already has an account. The otp function is the one judge of the code; after the code passes it signs the guest in
// as the number's owner and returns only the session. The app then sets the session and calls /otp/claim (unchanged).
const SESSION = { access_token: "at", refresh_token: "rt", expires_in: 3600 };
const inUse = (o: Partial<Deps> = {}) => deps({
  link: async () => ({ ok: false, error: "phone_in_use", message: "This number already has a GoServe account." }),
  identify: async (t) => (t === "guest-tok" ? { id: "g1", anonymous: true } : t === "google-tok" ? { id: "u-google", anonymous: false } : null),
  owner: async () => ({ id: "u-old", staff: false }),
  grant: async () => ({ ok: true, session: SESSION }), ...o,
});

Deno.test("in use: a guest with the right code is signed in as the number's owner, and only the session comes back", async () => {
  const granted: string[] = [];
  const res = await post(makeHandler(inUse({ grant: async (id) => { granted.push(id); return { ok: true, session: SESSION }; } })), "verify", { phone: "9876543210", code: "123456" }, { token: "guest-tok" });
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { ok: true, signed_in: true, phone: "919876543210", session: SESSION });
  assertEquals(granted, ["u-old"]);
});

Deno.test("in use: a caller that is not a guest gets phone_in_use as before, nothing is granted", async () => {
  let granted = 0;
  const res = await post(makeHandler(inUse({ grant: async () => { granted++; return { ok: true, session: SESSION }; } })), "verify", { phone: "9876543210", code: "123456" }, { token: "google-tok" });
  assertEquals([res.status, (await res.json()).error, granted], [409, "phone_in_use", 0]);
});

Deno.test("in use: a staff number is refused on the server with the staff line", async () => {
  let granted = 0;
  const res = await post(makeHandler(inUse({ owner: async () => ({ id: "u-k", staff: true }), grant: async () => { granted++; return { ok: true, session: SESSION }; } })), "verify", { phone: "9876543210", code: "123456" }, { token: "guest-tok" });
  const a = await res.json();
  assertEquals([res.status, a.error, granted], [403, "not_a_customer", 0]);
  assertEquals(typeof a.message, "string");
});

// Reviewer, 6 Dec 2026: the staff line is false for a number with no confirmed owner (unconfirmed on another account, or not found). That caller gets phone_in_use, as before.
Deno.test("in use: a number with no confirmed owner gets phone_in_use as before, never the staff line, nothing is granted", async () => {
  let granted = 0;
  const res = await post(makeHandler(inUse({ owner: async () => null, grant: async () => { granted++; return { ok: true, session: SESSION }; } })), "verify", { phone: "9876543210", code: "123456" }, { token: "guest-tok" });
  const a = await res.json();
  assertEquals([res.status, a.error, granted], [409, "phone_in_use", 0]);
  assertEquals(/staff/i.test(a.message), false);
});

Deno.test("in use: a failed grant (two at once) is a true line and no session", async () => {
  const res = await post(makeHandler(inUse({ grant: async () => ({ ok: false, error: "sign_in_clash", message: "Another sign-in for this number is in progress. Try again." }) })), "verify", { phone: "9876543210", code: "123456" }, { token: "guest-tok" });
  const a = await res.json();
  assertEquals([res.status, a.error, "session" in a], [409, "sign_in_clash", false]);
});

// The grant itself (reviewer, 6 Dec 2026): the account's password state is the same after the grant. otp_grant_begin_v1 saves the account's own hash and sets
// a one-time one from a random secret of 32 bytes; the password grant runs; otp_grant_end_v1 puts the saved hash back, also after a failed grant.
const grantFetch = (o: { begin?: boolean | "throws" | "500"; token?: boolean; endThrows?: boolean } = {}) => {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body ?? "{}"));
    calls.push({ url, body });
    if (url.endsWith("/rpc/otp_grant_begin_v1")) {
      if (o.begin === "throws") throw new Error("connection reset after the database answered");
      if (o.begin === "500") return new Response("upstream timeout", { status: 504 });
      return new Response(JSON.stringify(o.begin ?? true), { status: 200 });
    }
    if (url.endsWith("/rpc/otp_grant_end_v1")) { if (o.endThrows) throw new Error("network down"); return new Response("null", { status: 200 }); }
    if (url.includes("/admin/users/")) throw new Error("the admin password API must not be used");
    return (o.token ?? true) ? new Response(JSON.stringify({ ...SESSION, user: { id: "u-old" } }), { status: 200 }) : new Response("{}", { status: 400 });
  }) as typeof fetch;
  return { f, calls };
};

Deno.test("grant: the one-time secret is 32+ random bytes, used once, never in the answer, and the saved password goes back after success and failure", async () => {
  for (const token of [true, false]) {
    const { f, calls } = grantFetch({ token });
    const r = await makeGrant(f, "https://x.test", "svc", "anon")("u-old", "919876543210");
    const begin = calls.find((c) => c.url.endsWith("/rpc/otp_grant_begin_v1"))!;
    const secret = String(begin.body.p_secret);
    assertEquals(begin.body.p_user, "u-old");
    assertEquals(secret.length >= 43, true);   // 32 bytes in base64url
    assertEquals(calls.find((c) => c.url.includes("grant_type=password"))!.body, { phone: "919876543210", password: secret });
    assertEquals(calls.filter((c) => c.url.endsWith("/rpc/otp_grant_end_v1")).map((c) => c.body), [{ p_user: "u-old" }]);
    assertEquals(calls.at(-1)!.url.endsWith("/rpc/otp_grant_end_v1"), true);
    assertEquals(JSON.stringify(r).includes(secret), false);
    assertEquals(r.ok, token);
    if (r.ok) assertEquals(r.session, SESSION);
  }
});

Deno.test("grant: another grant running for the account is a true line, and nothing is put back that this call did not save", async () => {
  const { f, calls } = grantFetch({ begin: false });
  const r = await makeGrant(f, "https://x.test", "svc", "anon")("u-old", "919876543210");
  assertEquals(r.ok ? "" : r.error, "sign_in_clash");
  assertEquals(calls.some((c) => c.url.includes("grant_type=password") || c.url.endsWith("/rpc/otp_grant_end_v1")), false);
});

// Reviewer, 6 Dec 2026: the put-back can fail (network). The sign-in already worked, so the session still comes back; one line is logged, with no value.
// The next grant for the account takes the hold over and puts the saved password back (scripts/test_otp_grant_hold.py).
Deno.test("grant: a failed put-back keeps the session and logs one line with no secret", async () => {
  const { f, calls } = grantFetch({ endThrows: true });
  const logs: string[] = [];
  const err = console.error;
  console.error = (...a: unknown[]) => { logs.push(a.map(String).join(" ")); };
  try {
    const r = await makeGrant(f, "https://x.test", "svc", "anon")("u-old", "919876543210");
    assertEquals(r.ok, true);
  } finally { console.error = err; }
  const secret = String(calls[0].body.p_secret);
  assertEquals(logs.length, 1);
  assertEquals(logs[0].includes(secret), false);
});

// Reviewer, 6 Dec 2026 (stale holds): once begin was sent, end always runs, also when begin's answer could not be read (the database may have changed).
Deno.test("grant: begin's answer unreadable still puts the saved password back, and the caller gets otp_unavailable", async () => {
  for (const begin of ["throws", "500"] as const) {
    const { f, calls } = grantFetch({ begin });
    let threw = false;
    try { await makeGrant(f, "https://x.test", "svc", "anon")("u-old", "919876543210"); } catch { threw = true; }
    assertEquals(threw, true, begin);
    assertEquals(calls.filter((c) => c.url.endsWith("/rpc/otp_grant_end_v1")).map((c) => c.body), [{ p_user: "u-old" }], begin);
    assertEquals(calls.some((c) => c.url.includes("grant_type=password")), false, begin);
  }
});

// Reviewer, 6 Dec 2026: a grant that died leaves a hold; every sign-in route puts back holds older than 60 seconds before it does anything else.
Deno.test("verify: stale holds are swept first, and a failed sweep does not stop the sign-in", async () => {
  const order: string[] = [];
  const h = makeHandler(deps({ sweep: async () => { order.push("sweep"); }, check: async () => { order.push("check"); return { ok: true, phone: "919876543210" }; } }));
  assertEquals((await post(h, "verify", { phone: "9876543210", code: "123456" })).status, 200);
  assertEquals(order, ["sweep", "check"]);
  const logs: string[] = [];
  const err = console.error;
  console.error = (...a: unknown[]) => { logs.push(a.map(String).join(" ")); };
  try {
    const h2 = makeHandler(deps({ sweep: async () => { throw new Error("db down"); } }));
    assertEquals((await post(h2, "verify", { phone: "9876543210", code: "123456" })).status, 200);
  } finally { console.error = err; }
  assertEquals(logs, ["otp: putting back stale grant holds failed"]);
});

Deno.test("send: no sweep (it touches no account)", async () => {
  let swept = 0;
  await post(makeHandler(deps({ sweep: async () => { swept++; } })), "send", { phone: "9876543210" });
  assertEquals(swept, 0);
});

// Epic #1953, the email and password way (customer app only, owner, 6 Dec 2026). Reviewer's conditions: the password is never logged or echoed, a cap per
// guest and per email (scripts/test_email_signin.py), two sign-ups at once give one account and a true line (never a 5xx), the state is re-checked at create.
const PW = "kitchen-door-42";
const quiet = async (fn: () => Promise<void>) => {
  const logs: string[] = [];
  const [e, l, w] = [console.error, console.log, console.warn];
  console.error = console.log = console.warn = (...a: unknown[]) => { logs.push(a.map(String).join(" ")); };
  try { await fn(); } finally { [console.error, console.log, console.warn] = [e, l, w]; }
  return logs;
};

Deno.test("email: a guest learns the state of a trimmed, lower-cased email, after the sweep", async () => {
  const order: string[] = [];
  const h = makeHandler(deps({ sweep: async () => { order.push("sweep"); }, emailState: async (g, e) => { order.push(`state ${g} ${e}`); return { ok: true, state: "password" }; } }));
  const res = await post(h, "email", { email: "  Asha@Example.com " }, { token: "guest-tok" });
  assertEquals([res.status, await res.json()], [200, { ok: true, state: "password" }]);
  assertEquals(order, ["sweep", "state g1 asha@example.com"]);
});

Deno.test("email and email-signup: only a guest; no token is 401, a signed-in caller is 409", async () => {
  for (const route of ["email", "email-signup"]) {
    let asked = 0;
    const h = makeHandler(deps({ emailState: async () => { asked++; return { ok: true, state: "new" }; }, signupCheck: async () => { asked++; return { ok: true }; } }));
    assertEquals((await post(h, route, { email: "a@example.com", password: PW }, { token: null })).status, 401, route);
    const res = await post(h, route, { email: "a@example.com", password: PW }, { token: "old-tok" });
    assertEquals([res.status, (await res.json()).error], [409, "not_a_guest"], route);
    assertEquals(asked, 0, route);
  }
});

Deno.test("email: each refusal from the database keeps its code and its status", async () => {
  for (const [error, status] of [["email_off", 403], ["too_many_tries", 429], ["invalid_email", 400], ["not_a_customer", 403], ["email_other_way", 409]] as const) {
    const res = await post(makeHandler(deps({ emailState: async () => ({ ok: false, error, message: "m" }) })), "email", { email: "a@example.com" }, { token: "guest-tok" });
    assertEquals([res.status, (await res.json()).error], [status, error], error);
  }
});

Deno.test("email-signup: a password under 8 or over 72 characters is refused before anything else", async () => {
  for (const pw of ["1234567", "x".repeat(73), 12345678]) {
    let asked = 0;
    const h = makeHandler(deps({ signupCheck: async () => { asked++; return { ok: true }; } }));
    const res = await post(h, "email-signup", { email: "a@example.com", password: pw }, { token: "guest-tok" });
    assertEquals([res.status, (await res.json()).error, asked], [400, "weak_password", 0], String(pw));
  }
});

Deno.test("email-signup: check, create, grant; the session comes back and the password is never in the answer or a log", async () => {
  const order: string[] = [];
  let text = "";
  const logs = await quiet(async () => {
    const h = makeHandler(deps({
      sweep: async () => { order.push("sweep"); },
      signupCheck: async (g, e) => { order.push(`check ${g} ${e}`); return { ok: true }; },
      createUser: async (e, p) => { order.push(`create ${e} ${p === PW}`); return { ok: true }; },
      passwordGrant: async (e, p) => { order.push(`grant ${e} ${p === PW}`); return { ok: true, session: SESSION }; },
    }));
    const res = await post(h, "email-signup", { email: " Asha@Example.com", password: PW }, { token: "guest-tok" });
    text = await res.text();
    assertEquals(res.status, 200);
  });
  assertEquals(JSON.parse(text), { ok: true, signed_in: true, session: SESSION });
  assertEquals(order, ["sweep", "check g1 asha@example.com", "create asha@example.com true", "grant asha@example.com true"]);
  assertEquals(text.includes(PW) || logs.some((l) => l.includes(PW)), false);
});

Deno.test("email-signup: the second of two sign-ups at once gets the true line, never a 5xx, and no grant", async () => {
  let granted = 0;
  const h = makeHandler(deps({
    createUser: async () => ({ ok: false, error: "email_in_use", message: "This email already has a GoServe account. Enter its password." }),
    passwordGrant: async () => { granted++; return { ok: true, session: SESSION }; },
  }));
  const res = await post(h, "email-signup", { email: "a@example.com", password: PW }, { token: "guest-tok" });
  assertEquals([res.status, (await res.json()).error, granted], [409, "email_in_use", 0]);
});

Deno.test("email-signup: a refusal of the check stops before create", async () => {
  for (const [error, status] of [["email_off", 403], ["too_many_tries", 429], ["email_in_use", 409], ["not_a_customer", 403]] as const) {
    let created = 0;
    const h = makeHandler(deps({ signupCheck: async () => ({ ok: false, error, message: "m" }), createUser: async () => { created++; return { ok: true }; } }));
    const res = await post(h, "email-signup", { email: "a@example.com", password: PW }, { token: "guest-tok" });
    assertEquals([res.status, (await res.json()).error, created], [status, error, 0], error);
  }
});

Deno.test("email-signup: a failure in create or grant is 502 with no detail, and the password is in no log", async () => {
  for (const o of [{ createUser: async () => { throw new Error(`boom ${PW}`); } }, { passwordGrant: async () => { throw new Error(`boom ${PW}`); } }] as Partial<Deps>[]) {
    let text = "";
    const logs = await quiet(async () => {
      const res = await post(makeHandler(deps(o)), "email-signup", { email: "a@example.com", password: PW }, { token: "guest-tok" });
      text = await res.text();
      assertEquals(res.status, 502);
    });
    assertEquals(JSON.parse(text), { ok: false, error: "otp_unavailable" });
    assertEquals(logs.some((l) => l.includes(PW)), false);
  }
});
