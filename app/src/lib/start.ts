// Design review, SCREEN-001, cards CR-0001 and CR-0005 (owner, 9 Dec 2026): how the customer app opens.
// Every open shows the GoServe name, never the pin and ring: the ring is for waits inside the app. The name fades in, stays while the sign-in
// check and the search for the kitchen run, then fades out as the next screen fades in. A start with no answer for 4 s says so and offers Try again.
import { useEffect, useRef, useState } from "react";

export const NAME_FADE_MS = 400;   // the name fades in; the same fade on the first open, where the intro follows it (lib/intro.ts)
export const START_MIN_MS = 500;   // the name stays until at least this long after the first frame, so it never flashes
export const START_OUT_MS = 250;   // the name fades out while the next screen fades in
export const STALL_MS = 4000;      // no answer for this long: two lines and Try again show under the name

const clock = () => (typeof performance === "undefined" ? Date.now() : performance.now());
let shownAt: number | null = null;   // when the start screen first showed on this page
let namedAt: number | null = null;   // when the name's picture arrived and its fade began
/** The start screen tells when the name began to fade in. */
export const markNamed = (): void => { namedAt ??= clock(); };
/** When the start screen first showed (now, if it never did: a welcome reached later in the visit). */
export const startShownAt = (): number => shownAt ?? clock();
/** The moment the name has finished fading in. The intro's thali never starts before it. */
export const nameInAt = (): number => (namedAt ?? shownAt ?? clock() - NAME_FADE_MS) + NAME_FADE_MS;

/** How long the start still has to stay, in ms. It never leaves in the middle of the name's fade. swap: the welcome comes next with the name in the
 *  same place, so nothing else is waited for. A name whose picture has not arrived (namedAtMs null) is not waited for: the next screen is ready. */
export function startStaysFor(nowMs: number, shownAtMs: number, swap: boolean, namedAtMs: number | null): number {
  return Math.max(0, Math.max(swap ? 0 : shownAtMs + START_MIN_MS, namedAtMs === null ? 0 : namedAtMs + NAME_FADE_MS) - nowMs);
}

const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Start = { show: boolean; leaving: boolean; stalled: boolean };
/** The start screen of one open. busy: the first checks still run. swap: see startStaysFor. tries: goes up with each Try again, which shows the start again. */
export function useStart(busy: boolean, swap: boolean, tries: number): Start {
  const t0 = useRef<number | null>(null);
  if (t0.current === null) { t0.current = clock(); shownAt ??= t0.current; }
  const [phase, setPhase] = useState<"show" | "out" | "gone">("show");
  const [stalled, setStalled] = useState(false);
  const first = useRef(true);
  useEffect(() => {   // Try again: the checks start afresh, so does the start screen and its 4 s
    if (first.current) { first.current = false; return; }
    t0.current = clock(); setPhase("show");
  }, [tries]);
  useEffect(() => {   // the checks are over: stay out the minimum, then leave; with the welcome next, or reduced motion, there is no fade
    if (busy || phase !== "show") return;
    const id = setTimeout(() => setPhase(swap || still() ? "gone" : "out"), startStaysFor(clock(), t0.current ?? clock(), swap, namedAt));
    return () => clearTimeout(id);
  }, [busy, phase, swap]);
  useEffect(() => {
    if (phase !== "out") return;
    const id = setTimeout(() => setPhase("gone"), START_OUT_MS);
    return () => clearTimeout(id);
  }, [phase]);
  useEffect(() => {
    setStalled(false);
    if (!busy || phase !== "show") return;
    const id = setTimeout(() => setStalled(true), STALL_MS);
    return () => clearTimeout(id);
  }, [busy, phase, tries]);
  return { show: phase !== "gone", leaving: phase === "out", stalled: stalled && busy && phase === "show" };
}

/** A picture that has arrived, or failed: either way nothing more is coming. */
export function pictureSettled(src: string): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  return new Promise((done) => { const im = new Image(); im.onload = im.onerror = () => done(); im.src = src; if (im.complete) done(); });
}
/** The name is a picture (story #1949). It fades in only once it is here, so it never pops in half-way through its fade. Night has its own file (ui.css). */
export function lockupSettled(doc: Document = document): Promise<void> {
  return pictureSettled(doc.documentElement.dataset.theme === "night" ? "/brand/lockup-night.png" : "/brand/lockup-day.png");
}
