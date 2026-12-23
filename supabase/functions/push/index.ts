// Story #351: POST /push/register and POST /push/notify (story #1067 adds POST /push/web). TEST DOUBLE: the push service is FakePush until the owner's FCM and Apple Developer clicks (docs/product/founder-checklist.md).
// register: the signed-in app saves its device token and platform. notify: the system (not an app) says an order changed; every device of that customer gets a push with the status text.
// notify is guarded by our own secret (PUSH_NOTIFY_SECRET) in the x-push-secret header. A token the push service says is dead is forgotten.
import { pushFromEnv, type Message, type Platform, type Push } from "../_shared/push.ts";
import { withRunLog, writeRunLog } from "../_shared/runlog.ts";
import { withCors } from "../_shared/cors.ts";
import { vapidFromEnv } from "../_shared/vapid.ts";
import { webSender, type WebSend, type WebSub } from "../_shared/webpush.ts";

type Refusal = { ok: false; error: string; message: string };
// Story #1067: web push at once. The database asks route /web with an outbox row; the function claims it, sends one VAPID push per subscription with the words inside, forgets dead ones and reports.
export type WebMessage = { title?: string; body?: string; order_id?: string; status?: string; url?: string } | null;
// 24 Dec: a kitchen alert also goes to the staff member's native kitchen app: devices are the Android tokens, device_message is what each of them gets (data only, the app draws it and rings).
export type WebJob = { ok: true; done: boolean; subscriptions: (WebSub & { message: WebMessage })[]; devices?: Device[]; device_message?: Message };
type Device = { platform: Platform; token: string };
export type WebDeps = {
  send: WebSend | null;   // null: the VAPID secrets are not set, so the function does not claim anything
  job: (outbox: number) => Promise<WebJob>;
  forget: (endpoint: string) => Promise<void>;
  done: (outbox: number, sent: number, failed: number, note?: string) => Promise<void>;
};
export type Deps = {
  web?: WebDeps;
  session: (req: Request) => Promise<string | null>;
  push: Push;
  register: (session: string, platform: Platform, token: string) => Promise<{ ok: true } | Refusal>;
  job: (order: string) => Promise<{ ok: true; status: string; eta_min?: number | null; kitchen?: string | null; kitchen_phone?: string | null; rider_phone?: string | null; call?: string | null; devices: Device[] } | Refusal>;
  forget: (token: string) => Promise<void>;
  trace?: (order: string, status: string, sent: number, failed: number, forgotten: number) => Promise<void>;   // item 5: one trace line per native send
  secret: () => string;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<string, number> = { order_not_found: 404, invalid_request: 400 };
const TEXT: Record<string, string> = {
  placed: "Your order is placed.", accepted: "The kitchen accepted your order.", preparing: "Your order is being cooked.", ready: "Your order is ready.",
  out_for_delivery: "Your order is on the way.", arriving: "Your rider is at your door.", delivered: "Your order was delivered.", cancelled: "Your order was cancelled.",
};
// Story 1936: the title is the fact for the step, the words of the menu bar (capsuleView). Never the app name: the iPhone adds "from GoServe" to every alert itself.
const TITLE: Record<string, string> = {
  placed: "Order placed", accepted: "Cooking now", preparing: "Cooking now", ready: "Food is ready", out_for_delivery: "On the way",
  arriving: "At your door", door_check: "At your door", delivered: "Delivered", cancelled: "Order cancelled", open: "Kitchen is open",
};
const MINUTES = /^\d+ min \u2022 /;   // the web title leads with the minutes (owner, 29 Nov, for the lock screen); the fact follows them
const titleOf = (status?: string | null, own?: string | null) => {
  const fact = TITLE[status ?? ""] ?? (status?.startsWith("kitchen_") && own ? own : "Order update");   // a kitchen alert keeps the title its database row gave it
  return (own?.match(MINUTES)?.[0] ?? "") + fact;
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const refuse = (r: Refusal) => json(STATUS[r.error] ?? 422, { ok: false, error: r.error, message: r.message });
// Constant time: the time taken does not tell how many characters matched.
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

// A database function that returns nothing (void) answers with an empty body: that is null, not an error (found on dev 8 Nov: every web push answered 502 after it had worked).
export const parseBody = (text: string) => (text ? JSON.parse(text) : null);
const GONE = new Set([404, 410]);   // the push service says this subscription is dead
// One message to every phone: a token the push service says is gone is forgotten, any other failure is counted.
async function toDevices(deps: Deps, devices: Device[], m: Message): Promise<{ sent: number; failed: number; forgotten: number }> {
  let sent = 0, failed = 0, forgotten = 0;
  for (const d of devices) {
    try {
      if ((await deps.push.send(d.platform, d.token, m)).gone) { await deps.forget(d.token); forgotten++; } else sent++;
    } catch { failed++; }
  }
  return { sent, failed, forgotten };
}
async function web(deps: Deps, outbox: unknown): Promise<Response> {
  const w = deps.web;
  if (!Number.isSafeInteger(outbox) || (outbox as number) < 1) return json(400, { ok: false, error: "invalid_request" });
  if (!w?.send) return json(503, { ok: false, error: "web_not_configured" });
  const id = outbox as number;
  const job = await w.job(id);
  if (job.done) return json(200, { ok: true, skipped: true });   // sent already, or claimed by the retry: nothing is sent twice
  let sent = 0, failed = 0, forgotten = 0, note: string | undefined;   // note: why the last send failed (a status or the error's name and start), for the trace line; never a key or an address
  for (const s of job.subscriptions) {
    const m = s.message ?? {};
    const payload = JSON.stringify({ title: titleOf(m.status, m.title), body: m.body ?? "Your order has an update.", order_id: m.order_id ?? null, status: m.status ?? null, url: m.url ?? null });
    try {
      const { status } = await w.send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload, { order_id: m.order_id, status: m.status });
      if (GONE.has(status)) { await w.forget(s.endpoint); forgotten++; } else if (status >= 200 && status < 300) sent++; else { failed++; note = `status ${status}`; }
    } catch (e) { failed++; note = `threw ${String((e as Error)?.name ?? "error")}: ${String((e as Error)?.message ?? "").replace(/https?:\/\/\S+/g, "[url]").slice(0, 80)}`; }
  }
  if (job.device_message && job.devices?.length) {
    const n = await toDevices(deps, job.devices, job.device_message);
    if (n.failed) note ??= `native ${n.failed} failed`;
    sent += n.sent; failed += n.failed; forgotten += n.forgotten;
    try { await deps.trace?.(job.device_message.order_id ?? "", `kitchen_${job.device_message.status}`, n.sent, n.failed, n.forgotten); } catch { /* a trace line must never fail a push */ }
  }
  await w.done(id, sent, failed, note);
  return json(200, { ok: true, sent, failed, forgotten });
}

export const makeHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const route = new URL(req.url).pathname.split("/").pop();
  if (route !== "register" && route !== "notify" && route !== "web") return json(404, { ok: false, error: "not_found" });
  let b: any;
  try { b = await req.json(); } catch { return json(400, { ok: false, error: "invalid_request" }); }
  try {
    if (route === "notify" || route === "web") {
      const secret = deps.secret();
      if (!secret) return json(503, { ok: false, error: "notify_not_configured" });
      if (!same(req.headers.get("x-push-secret") ?? "", secret)) return json(401, { ok: false, error: "unauthorized" });
      if (route === "web") return await web(deps, b?.outbox_id);
      if (!UUID.test(b?.order_id)) return json(400, { ok: false, error: "invalid_request" });
      const job = await deps.job(b.order_id);
      if (!job.ok) return refuse(job);
      const body = TEXT[job.status] ?? "Your order has an update.";
      const m = { title: titleOf(job.status), body, status: job.status, order_id: b.order_id, eta_min: job.eta_min ?? null, kitchen: job.kitchen ?? null, line: body, kitchen_phone: job.kitchen_phone ?? null, rider_phone: job.rider_phone ?? null, call: job.call ?? null };   // story 1896: the Android card draws these
      const { sent, failed, forgotten } = await toDevices(deps, job.devices, m);
      try { await deps.trace?.(b.order_id, job.status, sent, failed, forgotten); } catch { /* a trace line must never fail a push */ }
      return json(200, { ok: true, sent, failed, forgotten });
    }
    const session = await deps.session(req);
    if (!session) return json(401, { ok: false, error: "unauthorized", message: "Sign in first." });
    if ((b?.platform !== "android" && b?.platform !== "ios") || typeof b?.token !== "string" || !b.token.trim()) return json(400, { ok: false, error: "invalid_request" });
    const saved = await deps.register(session, b.platform, b.token);
    return saved.ok ? json(200, { ok: true }) : refuse(saved);
  } catch {
    return json(502, { ok: false, error: "push_unavailable" });   // no detail: a database or push-service message must never reach an app
  }
};

// The real data sources: the database rules with the service key; the login from the caller's own token; the push service from the environment (FakePush by default).
const url = () => Deno.env.get("SUPABASE_URL")!;
const service = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const rpc = async (fn: string, body: Record<string, unknown>) => {
  const res = await fetch(`${url()}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: service(), authorization: `Bearer ${service()}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error("rpc failed");
  return parseBody(await res.text());
};
const live = async (): Promise<Deps> => {
  const vapid = await vapidFromEnv();
  return {
  web: {
    send: vapid ? webSender(vapid) : null,
    job: (outbox) => rpc("push_web_job_v2", { p_outbox: outbox }),
    forget: async (endpoint) => { await rpc("push_web_forget_v2", { p_endpoint: endpoint }); },
    done: async (outbox, sent, failed, note) => { await rpc("push_web_done_v2", { p_outbox: outbox, p_sent: sent, p_failed: failed, p_note: note ?? null }); },
  },
  session: async (req) => {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    if (!token) return null;
    const res = await fetch(`${url()}/auth/v1/user`, { headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY")!, authorization: `Bearer ${token}` } });
    return res.ok ? ((await res.json()).id ?? null) : null;
  },
  push: await pushFromEnv(),
  register: (session, platform, token) => rpc("register_push_device_v2", { p_session: session, p_platform: platform, p_token: token }),
  job: (order) => rpc("push_job_v2", { p_order: order }),
  forget: async (token) => { await rpc("push_device_forget_v2", { p_token: token }); },
  trace: async (order, status, sent, failed, forgotten) => { await rpc("push_native_trace_v2", { p_order: order, p_status: status, p_sent: sent, p_failed: failed, p_forgotten: forgotten }); },
  secret: () => Deno.env.get("PUSH_NOTIFY_SECRET") ?? "",
  };
};
export const handler = withCors(withRunLog("push", async (req) => makeHandler(await live())(req), writeRunLog));   // story #356: one run_log row per call

if (import.meta.main) Deno.serve(handler);
