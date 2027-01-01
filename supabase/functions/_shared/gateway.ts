// Story #348: the payment gateway as an injected dependency. FakeGateway is a TEST DOUBLE: it makes up ids, records every call and moves no money.
// The real one is razorpay.ts: set PAYMENTS_PROVIDER=razorpay, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and PAYMENTS_WEBHOOK_SECRET (founder's keys).
export type Captured = { provider_payment_id: string; amount_paise: number; currency: string };
// What a message from the gateway says, once its signature is good. "other": a kind of message we do not act on.
export type Word = { kind: "paid"; provider_order_id: string; provider_payment_id: string; amount_paise: number | null; currency: string | null }
  | { kind: "refund"; provider_refund_id: string; provider_payment_id: string; ok: boolean } | { kind: "other" };
export type RefundState = "sent" | "done" | "failed";
export type Gateway = {
  provider: string;
  key?: string;   // the public half of the key: the page opens the payment with it. Never the secret one
  createOrder: (amount_paise: number, receipt: string) => Promise<{ provider_order_id: string; amount_paise: number; currency: string }>;
  refund: (provider_payment_id: string, amount_paise: number, key: string) => Promise<{ refund_id: string; done: boolean }>;   // the same key is the same refund, however often it is asked
  refundState: (provider_payment_id: string, provider_refund_id: string) => Promise<RefundState>;
  captured: (provider_order_id: string) => Promise<Captured | null>;   // was money taken for this order? The gateway's own books, not its messages
  word: (raw: string, headers: Headers, secret: string) => Promise<Word | null>;   // null: the signature is wrong or missing
};
// final: the gateway will never take this call as it is, so asking again is useless and a person must look.
export class GatewayError extends Error {
  constructor(message: string, readonly final = false) { super(message); }
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export async function hmac(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}
// Constant time: the time taken does not tell how many characters matched.
export const same = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

type Call = { kind: "create"; amount_paise: number; receipt: string } | { kind: "refund"; provider_payment_id: string; amount_paise: number };
export class FakeGateway implements Gateway {
  provider = "fake";
  calls: Call[] = [];
  createOrder(amount_paise: number, receipt: string) {
    this.calls.push({ kind: "create", amount_paise, receipt });
    return Promise.resolve({ provider_order_id: `fake_order_${crypto.randomUUID().slice(0, 8)}`, amount_paise, currency: "INR" });
  }
  refund(provider_payment_id: string, amount_paise: number, _key = "") {
    this.calls.push({ kind: "refund", provider_payment_id, amount_paise });
    return Promise.resolve({ refund_id: `fake_refund_${crypto.randomUUID().slice(0, 8)}`, done: true });
  }
  refundState(): Promise<RefundState> { return Promise.resolve("done"); }
  captured(): Promise<Captured | null> { return Promise.resolve(null); }
  // Our own small shape: the signature stands in the body, over `provider_order_id|provider_payment_id`.
  async word(raw: string, _headers: Headers, secret: string): Promise<Word | null> {
    const b = JSON.parse(raw);
    const ok = typeof b?.provider_order_id === "string" && typeof b?.provider_payment_id === "string" && typeof b?.signature === "string"
      && same(b.signature, await hmac(secret, `${b.provider_order_id}|${b.provider_payment_id}`));
    return ok ? { kind: "paid", provider_order_id: b.provider_order_id, provider_payment_id: b.provider_payment_id, amount_paise: null, currency: null } : null;
  }
}

// The fake one only where no real customer can be: the test project, or a machine of ours. Anywhere else a forgotten setting must stop the payment, not make one up.
const TEST_PROJECT = "tmxyizmkpwwfyazvrfhw";
export const fakeAllowed = (url: string | undefined): boolean => {
  if (!url) return true;   // no project at all: a unit test
  const host = new URL(url).hostname;
  return host === `${TEST_PROJECT}.supabase.co` || ["localhost", "127.0.0.1", "kong", "host.docker.internal"].includes(host);
};
export const gatewayFromEnv = async (env: (name: string) => string | undefined = (n) => Deno.env.get(n)): Promise<Gateway> => {
  if (env("PAYMENTS_PROVIDER") === "razorpay") {
    const { razorpay } = await import("./razorpay.ts");
    return razorpay();
  }
  if (!fakeAllowed(env("SUPABASE_URL"))) throw new GatewayError("PAYMENTS_PROVIDER is not set on a live project", true);
  return new FakeGateway();
};
