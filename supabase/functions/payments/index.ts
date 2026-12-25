// Online payment. Whose order and how much always come from the database, never from the request.
// create: the gateway is asked for the amount of the order; the payment is stored; the order waits for its money.
// check: the app is back from the UPI app: the gateway's own books are asked at once, so nobody waits for a message that is late or lost.
// switch-to-cash: the customer pays at the door instead (story #565).
// webhook: the gateway's message. Its signature over the raw body is the proof (gateway.ts, razorpay.ts); a bad one is 400 and writes nothing. A repeat changes nothing.
// tend: the database's own call every 15 seconds when there is money work (x-money-secret): send what is owed back, ask about open payments and refunds.
// The gateway JWT check is OFF for this function (supabase/config.toml, story #569), because the real Razorpay webhook has no login. Safe because: create, check and switch-to-cash
// read the caller's own token here (401 without it), the webhook is proved by its signature (400 without a good one), tend by our own secret (401). Do not add a route without one of these.
import { serverKey, publicKey, keyHeaders } from "../_shared/server.ts";
import { type Captured, type Gateway, gatewayFromEnv, GatewayError, hmac, type RefundState, same } from "../_shared/gateway.ts";
import { withRunLog, writeRunLog } from "../_shared/runlog.ts";
import { withCors } from "../_shared/cors.ts";

type Refusal = { ok: false; error: string; message: string };
type Paid = { ok: true; order_id: string; already_paid?: boolean; owed_back?: boolean; held?: boolean } | Refusal;
export type Due = { id: number; provider: string; provider_payment_id: string; amount_paise: number };
export type Deps = {
  session: (req: Request) => Promise<string | null>;
  gateway: Gateway;
  prepare: (order: string, session: string) => Promise<{ ok: true; amount_paise: number; existing: string | null } | Refusal>;
  store: (order: string, session: string, provider: string, providerOrderId: string) => Promise<{ ok: true } | Refusal>;
  markPaid: (provider: string, providerOrderId: string, providerPaymentId: string, amountPaise: number | null, currency: string | null) => Promise<Paid>;
  switchCash: (order: string, session: string) => Promise<{ ok: true } | Refusal>;
  secret: () => string;
  refundWord?: (provider: string, refundId: string, paymentId: string, ok: boolean) => Promise<unknown>;
  tend?: {
    secret: () => string;
    due: () => Promise<Due[]>;                                                        // what is owed back, taken by us
    sent: (id: number, refundId: string, done: boolean) => Promise<unknown>;
    failed: (id: number, why: string, final: boolean) => Promise<unknown>;
    open: () => Promise<{ provider: string; provider_order_id: string }[]>;           // payments nobody told us about
    unsure: () => Promise<{ id: number; provider_payment_id: string; provider_refund_id: string }[]>;   // refunds the gateway took and never spoke of again
    left?: () => Promise<string[]>; drop?: (names: string[]) => Promise<void>;   // photos to remove
  };
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<string, number> = { order_not_found: 404, order_not_payable: 409, already_paid: 409, payment_not_found: 404, payment_closed: 409 };
const ROUTES = ["create", "check", "switch-to-cash", "webhook", "tend"];
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const refuse = (r: Refusal) => json(STATUS[r.error] ?? 422, { ok: false, error: r.error, message: r.message });
export const sign = (secret: string, providerOrderId: string, providerPaymentId: string) => hmac(secret, `${providerOrderId}|${providerPaymentId}`);   // the FakeGateway's message

// Each row alone: one refund the gateway refuses never holds the next one back.
export async function tendMoney(gateway: Gateway, t: NonNullable<Deps["tend"]>, markPaid: Deps["markPaid"]): Promise<{ sent: number; failed: number; found: number }> {
  let sent = 0, failed = 0, found = 0;
  for (const r of await t.due()) {
    try {
      if (r.provider !== gateway.provider) throw new GatewayError(`this refund belongs to ${r.provider}`, true);
      const a = await gateway.refund(r.provider_payment_id, r.amount_paise, `goserve-refund-${r.id}`);
      await t.sent(r.id, a.refund_id, a.done); sent++;
    } catch (e) {
      await t.failed(r.id, e instanceof GatewayError ? e.message : "could not be sent", e instanceof GatewayError && e.final).catch(() => {}); failed++;
    }
  }
  for (const p of await t.open()) {
    if (p.provider !== gateway.provider) continue;
    const c: Captured | null = await gateway.captured(p.provider_order_id).catch(() => null);   // no answer: asked again later
    if (c) { await markPaid(p.provider, p.provider_order_id, c.provider_payment_id, c.amount_paise, c.currency).catch(() => {}); found++; }
  }
  for (const r of await t.unsure()) {
    const state: RefundState | null = await gateway.refundState(r.provider_payment_id, r.provider_refund_id).catch(() => null);
    if (state === "done") await t.sent(r.id, r.provider_refund_id, true).catch(() => {});
    if (state === "failed") await t.failed(r.id, "the gateway could not pay it back", true).catch(() => {});
  }
  if (t.left) {   // the photos of accounts that are gone, and those a customer took back: only the storage door can remove a file
    const names = await t.left().catch(() => [] as string[]);
    if (names.length) await t.drop!(names).catch(() => {});   // not removed: they stand on the list till the next round
  }
  return { sent, failed, found };
}

export const makeHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const route = new URL(req.url).pathname.split("/").pop();
  if (!route || !ROUTES.includes(route)) return json(404, { ok: false, error: "not_found" });
  if (route === "tend") {   // before the body is read: whoever has not our secret gets nothing
    const secret = deps.tend?.secret() ?? "";
    if (!secret) return json(503, { ok: false, error: "tend_not_configured" });
    if (!same(req.headers.get("x-money-secret") ?? "", secret)) return json(401, { ok: false, error: "unauthorized" });
    try { return json(200, { ok: true, ...await tendMoney(deps.gateway, deps.tend!, deps.markPaid) }); } catch { return json(502, { ok: false, error: "payment_unavailable" }); }
  }
  const raw = await req.text().catch(() => "");
  let b: any;
  try { b = JSON.parse(raw); } catch { return json(400, { ok: false, error: "invalid_request" }); }
  try {
    if (route === "webhook") {
      const secret = deps.secret();
      if (!secret) return json(503, { ok: false, error: "webhook_not_configured" });
      const w = await deps.gateway.word(raw, req.headers, secret);
      if (!w) return json(400, { ok: false, error: "invalid_signature" });
      if (w.kind === "refund") await deps.refundWord?.(deps.gateway.provider, w.provider_refund_id, w.provider_payment_id, w.ok);
      if (w.kind !== "paid") return json(200, { ok: true });
      const paid = await deps.markPaid(deps.gateway.provider, w.provider_order_id, w.provider_payment_id, w.amount_paise, w.currency);
      return paid.ok ? json(200, { ok: true, order_id: paid.order_id }) : refuse(paid);
    }
    const session = await deps.session(req);
    if (!session) return json(401, { ok: false, error: "unauthorized", message: "Sign in first." });
    if (!UUID.test(b?.order_id)) return json(400, { ok: false, error: "invalid_request" });
    if (route === "switch-to-cash") {
      const done = await deps.switchCash(b.order_id, session);
      return done.ok ? json(200, { ok: true }) : refuse(done);
    }
    const prep = await deps.prepare(b.order_id, session);
    if (route === "check") {   // paid already (the message was faster), or the gateway's books say so now, or not yet
      if (!prep.ok) return prep.error === "already_paid" ? json(200, { ok: true, paid: true }) : refuse(prep);
      const c = prep.existing ? await deps.gateway.captured(prep.existing) : null;
      if (!c) return json(200, { ok: true, paid: false });
      const paid = await deps.markPaid(deps.gateway.provider, prep.existing!, c.provider_payment_id, c.amount_paise, c.currency);
      return paid.ok ? json(200, { ok: true, paid: !paid.owed_back && !paid.held }) : refuse(paid);
    }
    if (!prep.ok) return refuse(prep);
    const who = { ok: true, provider: deps.gateway.provider, ...(deps.gateway.key ? { key: deps.gateway.key } : {}) };
    if (prep.existing) return json(200, { ...who, provider_order_id: prep.existing, amount_paise: prep.amount_paise, currency: "INR" });
    const made = await deps.gateway.createOrder(prep.amount_paise, b.order_id);
    const stored = await deps.store(b.order_id, session, deps.gateway.provider, made.provider_order_id);
    if (!stored.ok) return refuse(stored);
    return json(200, { ...who, provider_order_id: made.provider_order_id, amount_paise: made.amount_paise, currency: made.currency });
  } catch {
    return json(502, { ok: false, error: "payment_unavailable" });   // no detail: a gateway or database message must never reach an app
  }
};

// The real data sources: the database rules with the service key; the login from the caller's own token; the gateway from the environment (the fake one only on the test project).
const url = () => Deno.env.get("SUPABASE_URL")!;
const service = () => serverKey();
const rpc = async (fn: string, body: Record<string, unknown>) => {
  const res = await fetch(`${url()}/rest/v1/rpc/${fn}`, { method: "POST", headers: keyHeaders(service()), body: JSON.stringify(body) });
  if (!res.ok) throw new Error("rpc failed");
  return res.status === 204 ? null : await res.json();
};
const live = async (): Promise<Deps> => ({
  session: async (req) => {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    if (!token) return null;
    const res = await fetch(`${url()}/auth/v1/user`, { headers: { apikey: publicKey(), authorization: `Bearer ${token}` } });
    return res.ok ? ((await res.json()).id ?? null) : null;
  },
  gateway: await gatewayFromEnv(),
  prepare: (order, session) => rpc("payment_prepare_v2", { p_order: order, p_session: session }),
  store: (order, session, provider, providerOrderId) => rpc("payment_create_v2", { p_order: order, p_session: session, p_provider: provider, p_provider_order_id: providerOrderId }),
  markPaid: (provider, providerOrderId, providerPaymentId, amount, currency) => rpc("payment_paid_v3", { p_provider: provider, p_provider_order_id: providerOrderId, p_provider_payment_id: providerPaymentId, p_amount_paise: amount, p_currency: currency }),
  switchCash: (order, session) => rpc("payment_switch_to_cash_v2", { p_order: order, p_session: session }),
  secret: () => Deno.env.get("PAYMENTS_WEBHOOK_SECRET") ?? "",
  refundWord: (provider, refundId, paymentId, ok) => rpc("refund_word_v1", { p_provider: provider, p_provider_refund_id: refundId, p_provider_payment_id: paymentId, p_ok: ok }),
  tend: {
    secret: () => Deno.env.get("MONEY_SECRET") ?? "",
    due: () => rpc("refund_take_v1", { p_n: 10 }),
    sent: (id, refundId, done) => rpc("refund_sent_v1", { p_id: id, p_provider_refund_id: refundId, p_done: done }),
    failed: (id, why, final) => rpc("refund_failed_v1", { p_id: id, p_error: why, p_final: final }),
    open: () => rpc("payments_to_ask_v1", { p_n: 10 }),
    unsure: () => rpc("refunds_to_ask_v1", { p_n: 10 }),
    left: async () => {
      const res = await fetch(`${url()}/rest/v1/photo_leavings?select=name&order=at&limit=50`, { headers: keyHeaders(service()) });
      return res.ok ? ((await res.json()) as { name: string }[]).map((x) => x.name) : [];
    },
    drop: async (names) => {
      for (const [bucket, mine] of [["order-photos", names.filter((n) => !n.startsWith("pack/"))], ["pack", names.filter((n) => n.startsWith("pack/"))]] as [string, string[]][]) {   // the kitchen's photos of packed food lie in their own place
        if (!mine.length) continue;
        const gone = await fetch(`${url()}/storage/v1/object/${bucket}`, { method: "DELETE", headers: keyHeaders(service()), body: JSON.stringify({ prefixes: mine }) });
        if (!gone.ok) throw new Error("photos not removed");
      }
      await fetch(`${url()}/rest/v1/photo_leavings?name=in.(${names.map((n) => `"${n}"`).join(",")})`, { method: "DELETE", headers: keyHeaders(service()) });
    },
  },
});
export const handler = withCors(withRunLog("payments", async (req) => {
  let deps: Deps;
  try { deps = await live(); } catch { return json(502, { ok: false, error: "payment_unavailable" }); }   // no gateway is set on a live project: nothing is made up
  return makeHandler(deps)(req);
}, writeRunLog));   // story #356: one run_log row per call

if (import.meta.main) Deno.serve(handler);
