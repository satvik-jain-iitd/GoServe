// How the customer app opens (CUSTOMER-001; CR-0001, CR-0002, CR-0046, CR-0049, CR-0080): the logo stands, the film opens into the next screen, and a phone without a network is told so.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { introSeen, STALL_MS } from "../../src/lib/start";
import { clockAt, CUES, frame, logoAt, type Goal } from "../../src/lib/opening";
import { unreachable } from "../../src/lib/supabase";
import { Opening } from "../../src/ui/Opening";

const read = (f: string) => readFileSync(resolve(__dirname, "../..", f), "utf8");
const app = read("src/App.tsx");
const TALL = { w: 412, h: 915, night: false }, SHORT = { w: 360, h: 640, night: false };
const goal: Goal = { card: { x: 20, y: 109, w: 372, h: 684, r: 10 }, top: 339 };
const px = (v: string | number | undefined) => parseFloat(String(v));

describe("the opening's clock (CR-0080)", () => {
  it("the box takes 5.0 s with the logo 1.9 s of it, the pin 2.7 s with 1.2 s; the logo stands still for at least 1.0 s and 0.6 s", () => {
    expect([CUES.box.end, CUES.box.let[1], CUES.pin.end, CUES.pin.let[1]]).toEqual([5, 1.9, 2.7, 1.2]);
    expect(CUES.box.let[0] - CUES.box.inn[1]).toBeCloseTo(1);
    expect(CUES.pin.let[0] - CUES.pin.inn[1]).toBeCloseTo(0.6);
  });
  it("a late answer keeps the logo still and cuts no movement short; an early one changes nothing", () => {
    expect(clockAt("pin", 9, null)).toBe(1);
    expect(clockAt("pin", 9, 9)).toBe(1);
    expect(clockAt("pin", 9.5, 9)).toBeCloseTo(1.5);
    expect(clockAt("pin", 2, 0.3)).toBe(2);
  });
  it("one thing moves at a time: the letters are gone before the lid turns, and the words come last", () => {
    expect(frame("box", 1.9, TALL, goal).letters.opacity).toBeCloseTo(0);
    expect(frame("box", 1.9, TALL, goal).lid.transform).toBe("rotateX(0deg)");
    expect(frame("box", 4.6, TALL, goal).film.opacity).toBe(1);
  });
});
describe("the opening ends exactly on the next screen (CR-0080)", () => {
  for (const [film, stage] of [["pin", TALL], ["box", TALL], ["pin", SHORT], ["box", SHORT]] as const) it(`${film} at ${stage.w} x ${stage.h}: the top and the photo stand where the screen has them, then the film is gone`, () => {
    const g: Goal = stage === SHORT ? { card: { x: 20, y: 99, w: 320, h: 419, r: 10 }, top: 249 } : goal;
    const e = frame(film, CUES[film].end, stage, g);
    expect([px(e.top.left), px(e.top.top), px(e.top.width), px(e.top.height)]).toEqual([0, 0, stage.w, g.top]);
    const box = film === "pin" ? e.photo : e.box;
    expect([px(box.left), px(box.top), px(box.width), px(box.height)].map(Math.round)).toEqual([g.card.x, g.card.y, g.card.w, g.card.h]);
    expect(e.film.opacity).toBe(0);
  });
  it("the logo stands in the middle, 62 % of the width and never more than 300 px", () => {
    expect(logoAt(TALL).w).toBeCloseTo(255, 0);
    expect(logoAt({ w: 512, h: 915, night: false }).w).toBe(300);
    expect(logoAt(TALL).x * 2 + logoAt(TALL).w).toBeCloseTo(412);
  });
});
describe("the opening on the screen", () => {
  const html = (p: object) => { (globalThis as { innerWidth?: number }).innerWidth = 412; (globalThis as { innerHeight?: number }).innerHeight = 915; return renderToStaticMarkup(createElement(Opening, { film: "pin", ready: false, onDone: () => undefined, ...p } as never)); };
  it("is named Loading once for a screen reader, with the logo in its own colours and no ring", () => {
    expect(html({}).match(/aria-label="Loading"/g)).toHaveLength(1);
    expect(html({})).toContain("/brand/lockup-day.webp");
    expect(html({})).not.toContain("ui-wait");
  });
  it("a stall says its two lines once, outside the Loading status, with Try again 48 px tall to the touch (CR-0045, CR-0046)", () => {
    expect(STALL_MS).toBe(4000);
    const h = html({ stalled: true, onRetry: () => undefined });
    expect(h.match(/role="alert"/g)).toHaveLength(1);
    expect(h.replace(/<div role="status"[^>]*><\/div>/, "")).toContain("This is taking longer than usual.");
    expect(h).toMatch(/class="ui-btn ghost ui-touch48"[^>]*>Try again/);
  });
  it("blocked storage never makes every open a first one", () => { expect(introSeen()).toBe(true); });
  it("covers the first checks; the pin and ring is kept for waits after it", () => {
    expect(app).toMatch(/wall && start\.show && <Opening key=\{startTry\} film=\{film\} quick=\{again\} ready=/);
    expect(app).toMatch(/start\.show \? null : <Waiting \/>/);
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
  it("Given any phone, with a sign-in or new (CR-0049), when the check cannot reach the server, then the one no-internet screen shows with Try again, not the sign-in screen", () => {
    expect(app).toMatch(/wall && startFail \? <OfflineEmpty onRetry=\{retryStart\} \/>/);
    expect(app).toMatch(/if \(!data\.user && unreachable\(error\)\) \{ if \(alive\) setStartFail\(true\); return; \}/);
    expect(app).toMatch(/if \(unreachable\(e\)\) setStartFail\(true\); else setSignedIn\(false\);/);
  });
});


describe("index.html (CR-0080)", () => {
  const html = read("index.html");
  it("Given the customer app opens, then the logo and the one food photo its film needs are asked for at once", () => {
    expect(html).toContain('ask(t === "night" ? "/brand/lockup-night.webp" : "/brand/lockup-day.webp", true)');
    expect(html).toContain('ask(seen ? "/food/tadka.webp" : "/food/tray.webp")');
    expect(html).toMatch(/\/\^\\\/customer\(\\\/\|\$\)\/\.test\(location\.pathname\)/);
  });
  it("the phone's status bar takes the colour of the top (CR-0073, CR-0079)", () => expect(html).toContain('t === "night" ? "#1c2740" : "#45654e"'));
});
