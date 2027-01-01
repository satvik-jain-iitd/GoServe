// The real gateway (written from Razorpay's documents, 24 Dec 2026; not yet run with real keys). Orders, payments of an order, refunds and messages.
// Keys: RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (calls), PAYMENTS_WEBHOOK_SECRET (messages). A key never leaves this file: not into an answer, an error or a log.
// Every call ends after 10 seconds. A refund carries its own key (X-Refund-Idempotency), so a repeat after a lost answer is the same refund.
import { type Captured, type Gateway, GatewayError, hmac, type RefundState, same, type Word } from "./gateway.ts";

const API = "https://api.razorpay.com/v1";
type Fetch = typeof fetch;
const text = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);

export const razorpay = (env: (k: string) => string | undefined = (k) => Deno.env.get(k), get: Fetch = fetch): Gateway => {
  const id = env("RAZORPAY_KEY_ID"), secret = env("RAZORPAY_KEY_SECRET");
  if (!id || !secret) throw new GatewayError("the Razorpay keys are not set", true);
  const auth = `Basic ${btoa(`${id}:${secret}`)}`;
  const call = async (method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<any> => {
    let res: Response;
    try {
      res = await get(`${API}${path}`, { method, headers: { authorization: auth, "content-type": "application/json", ...extra }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new GatewayError("the gateway did not answer");
    }
    const a = await res.json().catch(() => null);
    if (res.ok && a) return a;
    // 4xx: it will never take this call as it is, except when it says "too many" (429), "at the same time" (409) or "who are you" (401: a wrong key can be put right).
    // A balance too small for a refund answers 400 too ("invalid request sent" with test keys, "enough balance" on its page), so that is asked again (#2074).
    const short = /invalid request sent|enough balance/i.test(a?.error?.description ?? "");
    const final = res.status >= 400 && res.status < 500 && ![401, 409, 429].includes(res.status) && !short;
    throw new GatewayError(`the gateway said ${res.status}${text(a?.error?.code) ? ` ${a.error.code}` : ""}${text(a?.error?.description) ? `: ${String(a.error.description).slice(0, 120)}` : ""}`, final);
  };
  return {
    provider: "razorpay", key: id,
    createOrder: async (amount_paise, receipt) => {
      const o = await call("POST", "/orders", {
        amount: amount_paise, currency: "INR", receipt: receipt.slice(0, 40), notes: { order_id: receipt },
        payment: { capture: "automatic", capture_options: { automatic_expiry_period: 15, manual_expiry_period: 7200, refund_speed: "normal" } },   // money that a bank says yes to after 15 minutes goes back by itself
      });
      if (!text(o.id) || o.amount !== amount_paise) throw new GatewayError("the gateway made another order than we asked for", true);
      return { provider_order_id: o.id, amount_paise: o.amount, currency: o.currency };
    },
    captured: async (provider_order_id): Promise<Captured | null> => {
      const a = await call("GET", `/orders/${encodeURIComponent(provider_order_id)}/payments`);
      const p = (Array.isArray(a.items) ? a.items : []).find((x: any) => x?.status === "captured" && text(x.id));
      return p ? { provider_payment_id: p.id, amount_paise: p.amount, currency: p.currency } : null;
    },
    refund: async (provider_payment_id, amount_paise, key) => {
      const r = await call("POST", `/payments/${encodeURIComponent(provider_payment_id)}/refund`, { amount: amount_paise, speed: "normal" }, { "X-Refund-Idempotency": key });
      if (!text(r.id)) throw new GatewayError("the gateway gave no refund number");
      if (r.status === "failed") throw new GatewayError("the gateway could not pay it back", true);
      return { refund_id: r.id, done: r.status === "processed" };
    },
    refundState: async (provider_payment_id, provider_refund_id): Promise<RefundState> => {
      const r = await call("GET", `/payments/${encodeURIComponent(provider_payment_id)}/refunds/${encodeURIComponent(provider_refund_id)}`);
      return r.status === "processed" ? "done" : r.status === "failed" ? "failed" : "sent";
    },
    // The whole body as it came is signed. Read first, believed after.
    word: async (raw, headers, webhookSecret): Promise<Word | null> => {
      if (!same(headers.get("x-razorpay-signature") ?? "", await hmac(webhookSecret, raw))) return null;
      const b = JSON.parse(raw);
      const pay = b?.payload?.payment?.entity, ref = b?.payload?.refund?.entity;
      if ((b?.event === "payment.captured" || b?.event === "order.paid") && text(pay?.id) && text(pay?.order_id)) {
        return { kind: "paid", provider_order_id: pay.order_id, provider_payment_id: pay.id, amount_paise: pay.amount, currency: pay.currency };
      }
      if ((b?.event === "refund.processed" || b?.event === "refund.failed") && text(ref?.id) && text(ref?.payment_id)) {
        return { kind: "refund", provider_refund_id: ref.id, provider_payment_id: ref.payment_id, ok: b.event === "refund.processed" };
      }
      return { kind: "other" };
    },
  };
};
