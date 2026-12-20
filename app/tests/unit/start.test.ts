// Design review, SCREEN-001, cards CR-0001, CR-0002 and CR-0005 (owner, 9 Dec 2026): how the customer app opens.
// CR-0005: every open shows the GoServe name, never the pin and ring; it fades out as the next screen fades in.
// CR-0001: a start with no answer for 4 s shows two lines and Try again under the name.
// CR-0002: on a phone that holds a saved sign-in, a check that cannot reach the server shows the no-internet screen and keeps the sign-in.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { NAME_FADE_MS, STALL_MS, START_MIN_MS, START_OUT_MS, startStaysFor } from "../../src/lib/start";
import { unreachable } from "../../src/lib/supabase";
import { holdsSignIn } from "../../src/lib/deviceOwner";
import { StartScreen } from "../../src/ui";

const read = (f: string) => readFileSync(resolve(__dirname, "../..", f), "utf8");
const css = read("src/ui/ui.css");
const app = read("src/App.tsx");

describe("the start of the customer app (cards CR-0001, CR-0005)", () => {
  it("Given the card's numbers, then the name fades in over 0.4 s, stays until 0.5 s, leaves over 0.25 s, and a stall is 4 s", () => {
    expect([NAME_FADE_MS, START_MIN_MS, START_OUT_MS, STALL_MS]).toEqual([400, 500, 250, 4000]);
  });

  it("Given a later open whose checks end early, when the name came at once, then the start stays until 0.5 s", () => {
    expect(startStaysFor(100, 0, false, 20)).toBe(400);
    expect(startStaysFor(520, 0, false, 20)).toBe(0);   // never a negative wait
  });
  it("Given the name's picture came late, when the checks end, then the start does not leave in the middle of the name's fade", () => {
    expect(startStaysFor(350, 0, false, 300)).toBe(350);   // until 300 + 400
  });
  it("Given the name's picture has not come at all, then the next screen is not held for it", () => {
    expect(startStaysFor(100, 0, false, null)).toBe(400);
    expect(startStaysFor(100, 0, true, null)).toBe(0);
  });
  it("Given the first open (the welcome follows with the name in the same place), then only the name's own fade is waited for", () => {
    expect(startStaysFor(100, 0, true, 20)).toBe(320);
  });

  it("Given a later open, when the start shows, then it is the name alone, named Loading for screen readers, with no pin and no ring", () => {
    const html = renderToStaticMarkup(createElement(StartScreen, { first: false }));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading"');
    expect(html).toContain('data-of="start"');
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).toContain('alt="GoServe"');
    expect(html).not.toMatch(/<svg|ui-wait|ui-skel/);
    expect(html).not.toMatch(/Try again/);
  });
  it("Given the first open, when the start shows, then the name sits in the welcome's own header box, so nothing moves when the welcome takes over", () => {
    const html = renderToStaticMarkup(createElement(StartScreen, { first: true }));
    expect(html).toMatch(/class="ui-start first"/);
    expect(html).toMatch(/<div class="ui-welcome"><header><div><img class="ui-logo ui-lockup"/);
    expect(html).toContain('class="ui-zigzag"');
  });
  it("Given no answer for 4 s, when the start is stalled, then the two lines and Try again show, in the no-internet screen's own styles", () => {
    const html = renderToStaticMarkup(createElement(StartScreen, { first: false, stalled: true, onRetry: () => undefined }));
    expect(html).toContain('<p class="ui-offline-title">This is taking longer than usual.</p>');
    expect(html).toContain('<p class="ui-offline-line">Check your network, then try again.</p>');
    expect(html).toContain('<button type="button" class="ui-btn ghost">Try again</button>');
    expect(html).toContain('role="alert"');
  });

  it("Given the style sheet, then the name fades in over 400 ms (opacity only), the start fades out over 250 ms, and reduced motion drops the fade out", () => {
    expect(css).toMatch(/\.ui-start\s*\{[^}]*position:\s*fixed[^}]*background:\s*var\(--md-background\)/);
    expect(css).toMatch(/\.ui-start\.named \.ui-lockup[^{]*\{[^}]*animation:\s*ui-start-in 400ms/);
    expect(css).toMatch(/\.ui-start\.out\s*\{[^}]*animation:\s*ui-start-out 250ms/);
    expect(css).toMatch(/@keyframes ui-start-in\s*\{\s*from\s*\{\s*opacity:\s*0;\s*\}\s*to\s*\{\s*opacity:\s*1;\s*\}\s*\}/);   // opacity only, so the name is drawn the same on the next screen
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{[^@]*\.ui-start\.out\s*\{[^}]*animation:\s*none/);
  });

  it("Given the app, when it opens, then the start screen covers the first checks and the pin and ring is kept for waits after it", () => {
    expect(app).toMatch(/<StartScreen first=\{firstOpen\} leaving=\{start\.leaving\} stalled=\{start\.stalled\} onRetry=\{retryStart\} \/>/);
    expect(app).not.toMatch(/mobileReady === undefined\)\) \? <Waiting \/>/);   // the old start: the ring on every open
    expect(app).toMatch(/waitingForAddresses \? \(\s*start\.show \? null : <Waiting \/>/);
  });
});

describe("no network at open (card CR-0002)", () => {
  it("Given the server cannot be reached, when the sign-in check fails, then that is told apart from an answer about the login", () => {
    expect(unreachable(new AuthRetryableFetchError("Failed to fetch", 0))).toBe(true);
    expect(unreachable(Object.assign(new Error("Could not connect. Check your internet and try again."), { unreachable: true }))).toBe(true);
    expect(unreachable(new AuthApiError("Invalid Refresh Token", 400, "refresh_token_not_found"))).toBe(false);
    expect(unreachable(new Error("anything else"))).toBe(false);
    expect(unreachable(null)).toBe(false);
  });
  it("Given the app and a phone that holds a sign-in, when the check cannot reach the server, then the one no-internet screen shows with Try again, not the sign-in screen", () => {
    expect(app).toMatch(/wall && startFail \? <OfflineEmpty onRetry=\{retryStart\} \/>/);
    expect(app).toMatch(/if \(!data\.user && unreachable\(error\) && holdsSignIn\(\)\) \{ if \(alive\) setStartFail\(true\); return; \}/);
    expect(app).toMatch(/if \(unreachable\(e\) && holdsSignIn\(\)\) setStartFail\(true\); else setSignedIn\(false\);/);
  });
});

describe("a saved sign-in (card CR-0002)", () => {
  const phone = (session: object | null) => { const m = new Map<string, string>(); if (session) m.set("sb-test-auth-token", JSON.stringify(session));
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  it("Given a stored session of a real user, then the phone holds a sign-in; a guest's session or none is not one", () => {
    expect(holdsSignIn(phone({ user: { id: "u1", is_anonymous: false } }))).toBe(true);
    expect(holdsSignIn(phone({ user: { id: "g1", is_anonymous: true } }))).toBe(false);
    expect(holdsSignIn(phone(null))).toBe(false);
  });
});

describe("index.html (cards CR-0004, CR-0005)", () => {
  const html = read("index.html");
  it("Given the customer app opens, then the name's picture is asked for at once, and on a first open the seven thali pictures too", () => {
    expect(html).toContain('ask(t === "night" ? "/brand/lockup-night.png" : "/brand/lockup-day.png")');
    expect(html).toContain('localStorage.getItem("gs_intro_seen")');
    expect(html).toContain('["p", "rotis", "rice", "dal", "paneer", "raita", "salad"]');
    expect(html).toMatch(/\/\^\\\/customer\(\\\/\|\$\)\/\.test\(location\.pathname\)/);
  });
});
