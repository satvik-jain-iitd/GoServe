// The real gateway against answers in the shape of Razorpay's documents. No network and no real key.
import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";
import { GatewayError, hmac } from "./gateway.ts";
import { razorpay } from "./razorpay.ts";

const ENV: Record<string, string> = { RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "s3cret-key" };
const make = (answer: (url: string, init: RequestInit) => Response | Promise<Response>) => {
  const asked: { url: string; method: string; headers: Record<string, string>; body: any }[] = [];
  const g = razorpay((k) => ENV[k], (async (url: string, init: RequestInit) => {
    asked.push({ url, method: init.method!, headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(init.body as string) : null });
    return await answer(url, init);
  }) as unknown as typeof fetch);
  return { g, asked };
};
const ok = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });

Deno.test("an order is made for exactly our amount, and is captured by itself", async () => {
  const { g, asked } = make(() => ok({ id: "order_1", amount: 28000, currency: "INR" }));
  assertEquals(await g.createOrder(28000, "7e57ab1e-0000-4000-8000-0000000000f1"), { provider_order_id: "order_1", amount_paise: 28000, currency: "INR" });
  assertEquals([asked[0].url, asked[0].method, asked[0].body.amount, asked[0].body.currency, asked[0].body.payment.capture, asked[0].body.receipt.length <= 40], ["https://api.razorpay.com/v1/orders", "POST", 28000, "INR", "automatic", true]);
  assertEquals(asked[0].headers.authorization, `Basic ${btoa("rzp_test_x:s3cret-key")}`);
  await assertRejects(() => make(() => ok({ id: "order_1", amount: 1, currency: "INR" })).g.createOrder(28000, "r"), GatewayError);
});

Deno.test("only captured money counts: a failed try and a mere yes of the bank do not", async () => {
  const items = [{ id: "pay_a", status: "failed", amount: 28000, currency: "INR" }, { id: "pay_b", status: "authorized", amount: 28000, currency: "INR" }];
  assertEquals(await make(() => ok({ items })).g.captured("order_1"), null);
  assertEquals(await make(() => ok({ items: [...items, { id: "pay_c", status: "captured", amount: 28000, currency: "INR" }] })).g.captured("order_1"), { provider_payment_id: "pay_c", amount_paise: 28000, currency: "INR" });
  assertEquals(await make(() => ok({})).g.captured("order_1"), null);
});

Deno.test("a refund carries its key, and pending is not yet done", async () => {
  const { g, asked } = make(() => ok({ id: "rfnd_1", status: "pending" }));
  assertEquals(await g.refund("pay_1", 500, "goserve-refund-1"), { refund_id: "rfnd_1", done: false });
  assertEquals([asked[0].url, asked[0].headers["X-Refund-Idempotency"], asked[0].body], ["https://api.razorpay.com/v1/payments/pay_1/refund", "goserve-refund-1", { amount: 500, speed: "normal" }]);
  assertEquals((await make(() => ok({ id: "rfnd_1", status: "processed" })).g.refund("pay_1", 500, "goserve-refund-1")).done, true);
  for (const [status, want] of [["processed", "done"], ["failed", "failed"], ["pending", "sent"]] as const) assertEquals(await make(() => ok({ status })).g.refundState("p", "r"), want);
});

Deno.test("what is worth asking again and what is not; no key and no secret ever stands in an error", async () => {
  for (const [status, final] of [[400, true], [404, true], [401, false], [409, false], [429, false], [500, false], [503, false]] as const) {
    const e = await assertRejects(() => make(() => ok({ error: { code: "BAD_REQUEST_ERROR", description: "no" } }, status)).g.refund("p", 1, "goserve-refund-1"), GatewayError);
    assertEquals([status, e.final], [status, final]);
    assertEquals(/s3cret|rzp_test/.test(e.message), false);
  }
  const down = await assertRejects(() => make(() => Promise.reject(new Error("rzp_test_x:s3cret-key refused"))).g.captured("o"), GatewayError);
  assertEquals([down.final, down.message], [false, "the gateway did not answer"]);
  assertThrows(() => razorpay(() => undefined), GatewayError);
});

Deno.test("a refund the balance cannot pay yet is asked again", async () => {
  for (const description of ["invalid request sent", "Your account does not have enough balance to carry out the refund operation."]) {   // seen with test keys; Razorpay's page
    const e = await assertRejects(() => make(() => ok({ error: { code: "BAD_REQUEST_ERROR", description } }, 400)).g.refund("p", 1, "goserve-refund-1"), GatewayError);
    assertEquals([description, e.final], [description, false]);
  }
});

Deno.test("a message is believed only with the signature over the raw body", async () => {
  const { g } = make(() => ok({}));
  const sent = async (b: unknown, secret = "hook") => { const raw = JSON.stringify(b); return g.word(raw, new Headers({ "x-razorpay-signature": await hmac(secret, raw) }), "hook"); };
  const pay = { event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 28000, currency: "INR" } } } };
  assertEquals(await sent(pay), { kind: "paid", provider_order_id: "order_1", provider_payment_id: "pay_1", amount_paise: 28000, currency: "INR" });
  assertEquals(await sent(pay, "another"), null);
  assertEquals(await g.word(JSON.stringify(pay), new Headers(), "hook"), null);
  assertEquals(await g.word(JSON.stringify(pay) + " ", new Headers({ "x-razorpay-signature": await hmac("hook", JSON.stringify(pay)) }), "hook"), null);   // one space more is another body
  const refund = (event: string) => ({ event, payload: { refund: { entity: { id: "rfnd_1", payment_id: "pay_1" } } } });
  assertEquals(await sent(refund("refund.processed")), { kind: "refund", provider_refund_id: "rfnd_1", provider_payment_id: "pay_1", ok: true });
  assertEquals(await sent(refund("refund.failed")), { kind: "refund", provider_refund_id: "rfnd_1", provider_payment_id: "pay_1", ok: false });
  assertEquals(await sent({ event: "payment.authorized", payload: pay.payload }), { kind: "other" });   // not yet taken: not paid
});
