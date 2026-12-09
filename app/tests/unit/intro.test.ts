// Design review, SCREEN-001, cards CR-0003 and CR-0004 (owner, 9 Dec 2026): the first open of a phone.
// CR-0003: the name fades in, the thali builds once, the card and the buttons come up; it plays once per phone and nothing loops.
// CR-0004: the thali starts only when its seven pictures have arrived; after 3 s the open goes on without the build.
// The running intro is checked in a browser: tests/e2e/app-start.spec.ts.
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CLOSING_S, INTRO_S, PICTURES_WAIT_MS, introSeen, introWanted, markIntroSeen, picturesSettled } from "../../src/lib/intro";

const read = (f: string) => readFileSync(resolve(__dirname, "../../src", f), "utf8");
const css = read("ui/ui.css");
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const media = (reduce: boolean) => (q: string) => ({ matches: reduce && q.includes("reduce") });

afterEach(() => vi.unstubAllGlobals());

describe("the first-open intro plays once per phone (card CR-0003)", () => {
  it("Given a phone that never opened the app, when it opens, then the intro is wanted; once it is marked seen it never is again", () => {
    vi.stubGlobal("localStorage", store()); vi.stubGlobal("matchMedia", media(false));
    expect(introSeen()).toBe(false);
    expect(introWanted()).toBe(true);
    markIntroSeen();
    expect(introSeen()).toBe(true);
    expect(introWanted()).toBe(false);
  });
  it("Given reduce motion is on, when the phone first opens the app, then the intro never plays, now or later", () => {
    vi.stubGlobal("localStorage", store()); vi.stubGlobal("matchMedia", media(true));
    expect(introWanted()).toBe(false);
    expect(introSeen()).toBe(true);
  });
  it("Given the phone's storage is blocked, then the intro is not played on every open", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(introSeen()).toBe(true);
    expect(introWanted()).toBe(false);
  });
  it("Given the card's numbers, then the build ends 4.56 s after the thali starts, the short ending takes 0.81 s, and the pictures are waited for 3 s", () => {
    expect([INTRO_S, CLOSING_S, PICTURES_WAIT_MS]).toEqual([4.56, 0.81, 3000]);
  });
});

describe("the thali stands still and waits for its pictures (cards CR-0003, CR-0004)", () => {
  it("Given the style sheet, then no thali layer has a looping animation any more", () => {
    expect(css).not.toMatch(/gs-th-/);
    expect(css).not.toMatch(/\.ui-thali[^{]*\{[^}]*infinite/);
  });
  it("Given the thali's pictures, when they are not all here, then its layers are held back, and they fade in once when they are", () => {
    expect(css).toMatch(/\.ui-thali > img, \.ui-thali > \.steam\s*\{\s*opacity:\s*0;/);
    expect(css).toMatch(/\.ui-thali\.ready > img, \.ui-thali\.ready > \.steam\s*\{\s*opacity:\s*1;\s*transition:\s*opacity 250ms/);
    expect(read("ui/Thali.tsx")).toMatch(/picturesSettled\(box\.current\)\.then\(\(\) => \{ if \(alive\) setReady\(true\); \}\)/);
  });
  it("Given the intro runs, then every part but the name is held back until its turn, and the thali until its pictures are here", () => {
    expect(css).toMatch(/\.ui-welcome\[data-intro\] \.ui-welcome-kicker, \.ui-welcome\[data-intro\] \.ui-slip-body > :not\(\.ui-welcome-thali\):not\(\.ui-ways\), \.ui-welcome\[data-intro\] \.ui-ways > \*\s*\{\s*opacity:\s*0;\s*transition:\s*none;/);
    expect(css).toMatch(/\.ui-welcome\[data-intro="wait"\] \.ui-thali\s*\{\s*opacity:\s*0;/);
  });
  it("Given the welcome with the thali, when it mounts, then it runs the intro only where it is wanted", () => {
    expect(read("screens/OtpSheet.tsx")).toMatch(/if \(!el \|\| !el\.querySelector\("\.ui-thali"\) \|\| !introWanted\(\)\) return; return runIntro\(el\);/);
  });
  it("Given nothing to wait for, when the pictures are asked about, then the answer comes at once", async () => {
    await expect(picturesSettled(null)).resolves.toBeUndefined();
  });
});
