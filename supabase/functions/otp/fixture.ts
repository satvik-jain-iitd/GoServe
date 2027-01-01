// Story #339: the otp handler wired to the FakeSms double and fixed answers, for the contract test (api/contract.test.ts). Never deployed: the folder's only function file is index.ts.
import { makeHandler } from "./index.ts";

export const handler = makeHandler({
  session: async (req) => (req.headers.get("authorization") ? "7e57ab1e-0000-4000-8000-0000000000a1" : null),
  issue: async (phone) => (phone === "9000000000" ? { ok: false, error: "too_many_sends", message: "Too many codes. Try again in a few minutes." } : { ok: true, code: "482913", expires_in_s: 600 }),
  sms: async () => false,
  check: async (_phone, code) => (code === "482913" ? { ok: true, phone: "919876543210" } : { ok: false, error: "wrong_code", message: "That code is not right." }),
  link: async () => ({ ok: true }),
  identify: async (token) => (token === "guest-tok" ? { id: "7e57ab1e-0000-4000-8000-0000000000a9", anonymous: true } : token === "old-tok" ? { id: "7e57ab1e-0000-4000-8000-0000000000a1", anonymous: false } : null),
  claim: async () => ({ ok: true, orders: 2 }),
  // epic #1953: the new ways, fixed answers only; no number has an owner, so verify takes the old link path the contract test checks
  ready: () => true,
  owner: async () => null,
  grant: async () => ({ ok: false, error: "sign_in_clash", message: "Try again." }),
  sweep: async () => {},
  emailState: async () => ({ ok: true, state: "new" }),
  signupCheck: async () => ({ ok: true }),
  createUser: async () => ({ ok: true }),
  passwordGrant: async () => ({ ok: true, session: { access_token: "a", refresh_token: "r", expires_in: 3600 } }),
});
