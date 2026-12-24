// Story #551: is the phone code asked at checkout? OFF by default, so today's checkout (name and phone typed on the bill, cash) keeps working.
// PLACEHOLDER (owner click): SMS provider — until the owner picks one, the otp function sends with FakeSms and no real phone gets a code.
// To switch on for real customers: the owner's SMS click, then set VITE_OTP_SMS=real and VITE_OTP_GATE=1 in .github/workflows/deploy-app.yml.
// A phone can also switch it on for itself (localStorage gs-otp-gate=1), which is how the tests and a dev phone try the sheets.
type Env = { VITE_OTP_GATE?: string; VITE_OTP_SMS?: string };

export const otpGateOn = (env: Env, storage?: Pick<Storage, "getItem">): boolean => {
  if (env.VITE_OTP_GATE === "1") return true;
  try { return storage?.getItem("gs-otp-gate") === "1"; } catch { return false; }   // blocked storage: off
};

// The gate is on for everyone but the sender is still the placeholder: a customer would wait for a code that never comes.
export const placeholderLeft = (env: Env): boolean => env.VITE_OTP_GATE === "1" && env.VITE_OTP_SMS !== "real";

// Story 829: the phone code login is a switch the admin flips (settings row otp_login_on). The phone's own override wins (tests, a dev phone), then the
// setting, then VITE_OTP_GATE, then off. `setting` is null when it could not be read: the app never waits on it and never shows a half screen.
// Story #1106: when the read fails (offline), the last setting this phone read stands in; the build value is only for a phone that never read one.
export const LAST_KEY = "gs-otp-last";
export const rememberOtpSetting = (on: boolean, storage: Pick<Storage, "setItem"> = window.localStorage): void => { try { storage.setItem(LAST_KEY, on ? "1" : "0"); } catch { /* blocked storage: no memory */ } };
export const otpLoginOn = (setting: boolean | null, env: Env, storage?: Pick<Storage, "getItem">): boolean => {
  try { if (storage?.getItem("gs-otp-gate") === "1") return true; } catch { /* blocked storage: no override */ }
  if (setting !== null) return setting;
  try { const last = storage?.getItem(LAST_KEY); if (last === "1" || last === "0") return last === "1"; } catch { /* blocked storage: no memory */ }
  return env.VITE_OTP_GATE === "1";
};


// Story #1961: the email sign-in switch (settings row email_login_on). No build value and no test override: a phone that never read the row shows no email way.
export const EMAIL_LAST_KEY = "gs-email-last";
export const rememberEmailSetting = (on: boolean, storage: Pick<Storage, "setItem"> = window.localStorage): void => { try { storage.setItem(EMAIL_LAST_KEY, on ? "1" : "0"); } catch { /* blocked storage: no memory */ } };
export const emailLoginOn = (setting: boolean | null, storage?: Pick<Storage, "getItem">): boolean => {
  if (setting !== null) return setting;
  try { return storage?.getItem(EMAIL_LAST_KEY) === "1"; } catch { return false; }
};

// CR-0052: the Google switch (settings row google_login_on). A phone that never read the row shows no Google way, unless nothing else is ready: then Google stands in, so no one is locked out.
export const GOOGLE_LAST_KEY = "gs-google-last";
export const rememberGoogleSetting = (on: boolean, storage: Pick<Storage, "setItem"> = window.localStorage): void => { try { storage.setItem(GOOGLE_LAST_KEY, on ? "1" : "0"); } catch { /* blocked storage: no memory */ } };
export const googleLoginOn = (setting: boolean | null, storage?: Pick<Storage, "getItem">): boolean => {
  if (setting !== null) return setting;
  try { return storage?.getItem(GOOGLE_LAST_KEY) === "1"; } catch { return false; }
};
export type Ways = { email: boolean; mobile: boolean; google: boolean };
export type Way = keyof Ways;
/** The ways the welcome shows, in the order of the board: email, mobile, Google, with mobile always there when it is on. One is always shown. */
export const waysShown = (w: Ways): Way[] => { const on = (["email", "mobile", "google"] as const).filter((k) => w[k]); return on.length ? on : ["google"]; };
