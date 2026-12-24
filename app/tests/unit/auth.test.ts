// Story S-M1 (#117): Sign in with Google is linked to the anonymous user, so the session id never changes (ADR-010, ADR-016).
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { googleInApp, linkGoogle, rememberReturn, signedInName, takeReturn } from "../../src/lib/auth";

describe("linkGoogle", () => {
  it("links a Google identity to the current user and comes back to the same page", async () => {
    const linkIdentity = vi.fn().mockResolvedValue({ data: {}, error: null });
    await expect(linkGoogle({ auth: { linkIdentity } }, "https://goserve-app.pages.dev/customer/")).resolves.toBeNull();
    expect(linkIdentity).toHaveBeenCalledWith({ provider: "google", options: { redirectTo: "https://goserve-app.pages.dev/customer/" } });
  });
  it("answers a plain message when Google or the link fails, and keeps the anonymous user", async () => {
    const linkIdentity = vi.fn().mockResolvedValue({ data: {}, error: { message: "boom" } });
    await expect(linkGoogle({ auth: { linkIdentity } }, "https://x/")).resolves.toBe("Could not start Google sign-in. Try again.");
  });
});

describe("linkGoogle in sign-in mode (story S-M5)", () => {
  it("signs in as the Google user instead of linking, for the kitchen, rider and ops apps", async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({ data: {}, error: null });
    const linkIdentity = vi.fn();
    await expect(linkGoogle({ auth: { linkIdentity, signInWithOAuth } }, "https://x/kitchen/", "signin")).resolves.toBeNull();
    expect(signInWithOAuth).toHaveBeenCalledWith({ provider: "google", options: { redirectTo: "https://x/kitchen/", queryParams: { prompt: "select_account" } } });
    expect(linkIdentity).not.toHaveBeenCalled();
  });
});

describe("linkGoogle strips the address fragment (story #842)", () => {
  // After a Google return the page is /customer/#. GoTrue joins redirect_to + "#" + tokens, so a kept "#" makes "##access_token" and the return is lost.
  it("hands GoTrue the address without its #, in both modes", async () => {
    const linkIdentity = vi.fn().mockResolvedValue({ data: {}, error: null });
    const signInWithOAuth = vi.fn().mockResolvedValue({ data: {}, error: null });
    await linkGoogle({ auth: { linkIdentity, signInWithOAuth } }, "https://x/customer/#");
    expect(linkIdentity.mock.calls[0][0].options.redirectTo).toBe("https://x/customer/");
    await linkGoogle({ auth: { linkIdentity, signInWithOAuth } }, "https://x/customer/#", "signin");
    expect(signInWithOAuth.mock.calls[0][0].options.redirectTo).toBe("https://x/customer/");
  });
  it("asks Google for its account chooser when signing in, not when linking (acceptance 8)", async () => {
    const linkIdentity = vi.fn().mockResolvedValue({ data: {}, error: null });
    const signInWithOAuth = vi.fn().mockResolvedValue({ data: {}, error: null });
    await linkGoogle({ auth: { linkIdentity, signInWithOAuth } }, "https://x/kitchen/", "signin");
    expect(signInWithOAuth.mock.calls[0][0].options.queryParams).toEqual({ prompt: "select_account" });
    await linkGoogle({ auth: { linkIdentity, signInWithOAuth } }, "https://x/customer/");
    expect(linkIdentity.mock.calls[0][0].options.queryParams).toBeUndefined();
  });
});

describe("signedInName", () => {
  it("is null for an anonymous user", () => {
    expect(signedInName({ is_anonymous: true, user_metadata: {} })).toBeNull();
    expect(signedInName(null)).toBeNull();
  });
  it("reads the Google name, then falls back to the email", () => {
    expect(signedInName({ is_anonymous: false, user_metadata: { full_name: "Asha Rao" }, email: "a@x.com" })).toBe("Asha Rao");
    expect(signedInName({ is_anonymous: false, user_metadata: {}, email: "a@x.com" })).toBe("a@x.com");
  });
});

import { authErrorFrom, friendlyAuth, ALREADY_IN_USE } from "../../src/lib/auth";
describe("authErrorFrom", () => {
  it("reads error_description from the return address, in the query or the hash", () => {
    expect(authErrorFrom("?error=server_error&error_description=Identity+is+already+linked", "")).toBe("Identity is already linked");
    expect(authErrorFrom("", "#error=access_denied&error_description=Access+denied")).toBe("Access denied");
  });
  it("is null when nothing went wrong", () => {
    expect(authErrorFrom("?join=abc", "")).toBeNull();
  });
});

// Story #635: a Google identity that is already on another user is not an error to show: the app signs in to that user. Raw text from the auth server never reaches the screen.
describe("friendlyAuth", () => {
  it("an identity already linked to another user means: say so kindly and sign in to that user", () => {
    expect(friendlyAuth("?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user", "")).toEqual({ message: ALREADY_IN_USE, signIn: true });
    expect(friendlyAuth("", "#error=server_error&error_description=Identity+is+already+linked+to+another+user")).toEqual({ message: ALREADY_IN_USE, signIn: true });
  });
  it("any other failure gets our own line, never the server's words", () => {
    expect(friendlyAuth("", "#error=access_denied&error_description=Access+denied")).toEqual({ message: "Could not sign in with Google. Try again.", signIn: false });
    expect(JSON.stringify(friendlyAuth("?error=x&error_description=secret+db+text", ""))).not.toContain("secret");
  });
  it("no error in the address means nothing to show", () => {
    expect(friendlyAuth("?join=abc", "")).toBeNull();
  });
  it("ALREADY_IN_USE is the line from the story", () => {
    expect(ALREADY_IN_USE).toBe("This Google account is already in use. Signing you in.");
  });
});

// Story #801: back from Google the app opens the screen the tap came from. The welcome screen (#667) shows the same button to a
// first-time customer, and they came for the menu, not for an empty account page.
describe("where Google comes back to (story #801)", () => {
  const withStorage = (fn: () => void) => {
    const store = new Map<string, string>();
    (globalThis as any).window = { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } };
    try { fn(); } finally { delete (globalThis as any).window; }
  };

  it("a tap on You comes back to You", () => {
    withStorage(() => { rememberReturn("account"); expect(takeReturn()).toBe(true); });
  });
  it("a tap on the welcome screen comes back to the menu", () => {
    withStorage(() => { rememberReturn("menu"); expect(takeReturn()).toBe(false); });
  });
  it("the choice is read once, so a later visit is not steered by it", () => {
    withStorage(() => { rememberReturn("account"); expect(takeReturn()).toBe(true); expect(takeReturn()).toBe(false); });
  });
  it("no choice stored opens the menu", () => {
    withStorage(() => { expect(takeReturn()).toBe(false); });
  });

  // The wiring is the bug: SignIn called rememberReturn() on every tap, whatever screen it sat on.
  const src = (p: string) => readFileSync(resolve(__dirname, "../../src", p), "utf8");
  it("SignIn always says where it is, and defaults to the menu", () => {
    const t = src("screens/SignIn.tsx");
    expect(t).toMatch(/returnTo\s*=\s*"menu"/);                 // the default is the safe one
    expect(t).not.toMatch(/rememberReturn\(\s*\)/);             // never the old no-argument call
    for (const m of t.matchAll(/rememberReturn\(([^)]*)\)/g)) expect(m[1].trim()).toBe("returnTo");
  });
  it("only You asks to come back to You", () => {
    expect(src("screens/AccountScreen.tsx")).toMatch(/returnTo="account"/);
    for (const p of ["screens/OtpSheet.tsx", "screens/KitchenGate.tsx", "screens/RiderGate.tsx", "screens/AdminScreen.tsx", "App.tsx"]) {
      expect(src(p), p).not.toMatch(/returnTo="account"/);
    }
  });
});

// Epic 1986, W6: in the Play app Google refuses its page inside a WebView, so Android's own account sheet gives an ID token through the bridge.
describe("Google sign-in in the Play app (epic 1986, W6)", () => {
  const ok = { data: {}, error: null };
  it("Given a guest in the app, when I pick my Google account, then the token is linked to my guest user and the app opens again signed in", async () => {
    const linkIdentity = vi.fn().mockResolvedValue(ok), reload = vi.fn();
    await expect(googleInApp({ auth: { linkIdentity } }, "link", async () => "tok.en nonce1", reload)).resolves.toBeNull();
    expect(linkIdentity).toHaveBeenCalledWith({ provider: "google", token: "tok.en", nonce: "nonce1" });
    expect(reload).toHaveBeenCalled();
  });
  it("Given my Google account is already another user, when I pick it, then this phone signs in to that user (story 635)", async () => {
    const linkIdentity = vi.fn().mockResolvedValue({ data: {}, error: { code: "identity_already_exists", message: "Identity is already linked to another user" } });
    const signInWithIdToken = vi.fn().mockResolvedValue(ok), reload = vi.fn();
    await expect(googleInApp({ auth: { linkIdentity, signInWithIdToken } }, "link", async () => "t n", reload)).resolves.toBeNull();
    expect(signInWithIdToken).toHaveBeenCalledWith({ provider: "google", token: "t", nonce: "n" });
    expect(reload).toHaveBeenCalled();
  });
  it("Given the account sheet, when I close it, then nothing changes and no error shows", async () => {
    const reload = vi.fn();
    await expect(googleInApp({ auth: {} }, "link", async () => "cancelled", reload)).resolves.toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });
  it("Given no token comes back (an older app, a failed sheet), when I tap, then I read our own line", async () => {
    for (const got of [null, "", "unknown", "only-one-part"]) await expect(googleInApp({ auth: {} }, "link", async () => got, vi.fn())).resolves.toBe("Could not sign in with Google. Try again.");
  });
  it("Given the auth server refuses the token, when I tap, then I read our own line, never its words", async () => {
    const linkIdentity = vi.fn().mockResolvedValue({ data: {}, error: { code: "bad_jwt", message: "invalid nonce" } }), reload = vi.fn();
    await expect(googleInApp({ auth: { linkIdentity } }, "link", async () => "t n", reload)).resolves.toBe("Could not sign in with Google. Try again.");
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("the Google button in the Play app (epic 1986, W6)", () => {
  it("Given the Play app, when I tap Continue with Google, then Android's account sheet is asked through the bridge, not Google's web page", () => {
    const src = readFileSync(resolve(__dirname, "../../src/screens/SignIn.tsx"), "utf8");
    expect(src).toMatch(/const inApp = inAppAgent\(navigator\.userAgent\);/);   // design review card CR-0007 keeps the busy bar until the sheet answers
    expect(src).toMatch(/inApp\s*\?\s*await googleInApp\(getClient\(\), mode, \(\) => askShell\("googleSignIn"/);
  });
});

describe("a Google sign-in that did not finish says why, with the way out (epic 1986, W6; rule 20)", () => {
  const line = (got: string) => googleInApp({ auth: {} }, "link", async () => got, vi.fn(), true);
  it("Given a phone with no Google account, when I tap, then I read that, and to sign in with my phone number", async () => {
    await expect(line("noaccount")).resolves.toBe("There is no Google account on this phone. Continue with your mobile number instead.");
  });
  it("Given a phone with no Google Play services, when I tap, then I read that Google sign-in does not work here, and the phone number way", async () => {
    await expect(line("noservices")).resolves.toBe("Google sign-in does not work on this phone. Continue with your mobile number instead.");
  });
  it("Given any other failure, when I tap, then I read to try again", async () => {
    await expect(line("failed")).resolves.toBe("Could not sign in with Google. Try again.");
  });
});

describe("Google sign-in in the app: one ask, and the way out only where it is (review of W6)", () => {
  it("Given a screen with no mobile button, when Google cannot work, then the line ends at the fact", async () => {
    await expect(googleInApp({ auth: {} }, "link", async () => "noaccount", vi.fn())).resolves.toBe("There is no Google account on this phone.");
    await expect(googleInApp({ auth: {} }, "link", async () => "noservices", vi.fn())).resolves.toBe("Google sign-in does not work on this phone.");
  });
  it("Given the sheet is open, when I tap again, then no second ask starts and both taps hear the one answer", async () => {
    let answer: (v: string) => void = () => {};
    const ask = vi.fn(() => new Promise<string>((r) => { answer = r; }));
    const a = googleInApp({ auth: {} }, "link", ask, vi.fn()), b = googleInApp({ auth: {} }, "link", ask, vi.fn());
    answer("cancelled");
    expect(await Promise.all([a, b])).toEqual([null, null]);
    expect(ask).toHaveBeenCalledTimes(1);
  });
  it("Given the welcome in the app, the mobile way out is offered only when the mobile way is on", () => {   // CR-0052: Google is one of the welcome's own ways, through useGoogle
    const sheet = readFileSync(resolve(__dirname, "../../src/screens/OtpSheet.tsx"), "utf8"), account = readFileSync(resolve(__dirname, "../../src/screens/AccountScreen.tsx"), "utf8");
    expect(sheet).toMatch(/useGoogle\(\{ mode: "signin", orMobile: ways\.mobile \}\)/);
    expect(sheet).not.toMatch(/<SignIn [^>]*orMobile/);   // the staff doors have no mobile way
    expect(account).not.toMatch(/orMobile/);
  });
});
