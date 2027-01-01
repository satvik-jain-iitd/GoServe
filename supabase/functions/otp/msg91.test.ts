// The MSG91 sender: off until the owner sets the three env values. Our own code is sent; MSG91 makes none.
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { msg91Sender } from "./msg91.ts";

const ENV: Record<string, string> = { OTP_SMS_PROVIDER: "msg91", MSG91_AUTH_KEY: "test-authkey", MSG91_OTP_TEMPLATE_ID: "tmpl1" };
const fake = (answer: unknown, status = 200) => {
  const asked: { url: URL; init?: RequestInit }[] = [];
  const f = ((u: string | URL | Request, init?: RequestInit) => { asked.push({ url: new URL(String(u)), init }); return Promise.resolve(new Response(JSON.stringify(answer), { status })); }) as typeof fetch;
  return { f, asked };
};

Deno.test("msg91: with no provider set nothing is sent", async () => {
  const { f, asked } = fake({ type: "success" });
  assertEquals(await msg91Sender(() => undefined, f)("919876543210", "482913", "sms"), false);
  assertEquals(asked.length, 0);
});

Deno.test("msg91: a text carries our code, the number and the template; the key is in the header", async () => {
  const { f, asked } = fake({ type: "success", request_id: "r1" });
  assertEquals(await msg91Sender((k) => ENV[k], f)("919876543210", "482913", "sms"), true);
  const { url, init } = asked[0];
  assertEquals([init?.method, url.origin, url.pathname], ["POST", "https://control.msg91.com", "/api/v5/otp"]);
  assertEquals(Object.fromEntries(url.searchParams), { template_id: "tmpl1", mobile: "919876543210", otp: "482913", otp_expiry: "10" });
  assertEquals((init?.headers as Record<string, string>).authkey, "test-authkey");
});

Deno.test("msg91: a call asks for the same code again by voice", async () => {
  const { f, asked } = fake({ type: "success" });
  assertEquals(await msg91Sender((k) => ENV[k], f)("919876543210", "482913", "call"), true);
  assertEquals([asked[0].url.pathname, asked[0].url.searchParams.get("retrytype"), asked[0].url.searchParams.get("mobile")], ["/api/v5/otp/retry", "voice", "919876543210"]);
  assertEquals(asked[0].url.searchParams.get("authkey"), "test-authkey");   // MSG91's retry doc takes the key in the address
});

Deno.test("msg91: a refusal or a missing key is an error that holds no key, number or code", async () => {
  for (const send of [
    msg91Sender((k) => ENV[k], fake({ type: "error", message: "test-authkey 919876543210" }).f),
    msg91Sender((k) => ENV[k], fake({ type: "success" }, 401).f),
    msg91Sender((k) => (k === "OTP_SMS_PROVIDER" ? "msg91" : undefined), fake({ type: "success" }).f),
  ]) {
    const e = await assertRejects(() => send("919876543210", "482913", "sms"), Error);
    assertEquals(/authkey|9876543210|482913/.test(e.message), false, e.message);
  }
});
