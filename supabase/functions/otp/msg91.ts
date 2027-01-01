// Sends our sign-in code by MSG91. Off until OTP_SMS_PROVIDER=msg91; then MSG91_AUTH_KEY and MSG91_OTP_TEMPLATE_ID must be set (a DLT approved template with ##OTP##).
// "call" asks MSG91 to say the code it was last given for this number. No error holds a key, a number or a code.
export const msg91Sender = (env: (k: string) => string | undefined = (k) => Deno.env.get(k), get: typeof fetch = fetch) =>
  async (phone: string, code: string, by: "sms" | "call"): Promise<boolean> => {
    if (env("OTP_SMS_PROVIDER") !== "msg91") return false;
    const key = env("MSG91_AUTH_KEY"), template = env("MSG91_OTP_TEMPLATE_ID");
    if (!key || !template) throw new Error("msg91 is not set up");
    const query = new URLSearchParams(by === "call" ? { authkey: key, mobile: phone, retrytype: "voice" } : { template_id: template, mobile: phone, otp: code, otp_expiry: "10" });
    const res = await get(`https://control.msg91.com/api/v5/otp${by === "call" ? "/retry" : ""}?${query}`, { method: by === "call" ? "GET" : "POST", headers: { authkey: key }, signal: AbortSignal.timeout(10_000) });
    const answer = await res.json().catch(() => null);
    if (!res.ok || answer?.type !== "success") throw new Error(`msg91 refused (${res.status})`);
    return true;
  };
