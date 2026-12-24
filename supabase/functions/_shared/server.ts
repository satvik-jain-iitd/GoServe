// Which server this is, and who knocks. A test double (made-up payments, a sign-in code everybody knows) may only answer on the test server or on a developer's own machine.
export { fakeAllowed as testServer } from "./gateway.ts";

/** The caller's internet address, for the ceilings on sign-in codes. Supabase's own edge writes the first one in the list; anything that does not look like an address is none. */
export const callerIp = (req: Request): string | null => {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return /^[0-9a-f.:]{3,45}$/i.test(ip) ? ip : null;
};
