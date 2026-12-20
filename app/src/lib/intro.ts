// Design review, SCREEN-001, cards CR-0003 and CR-0004 (owner, 9 Dec 2026: option B): the first open of this phone.
// The name is already on screen (lib/start.ts fades it in). Then the thali builds alone at the centre, the steam rises, the thali glides to its
// place, and the line under the name, the card, the title, the Terms line and the buttons fade in. Nothing appears in one frame.
// It plays once per phone (gs_intro_seen) and nothing moves after it: the old 6 s loop is gone.
// The thali starts only when its seven pictures have arrived. If they are not here 3 s after the app's first frame, this open goes without the
// intro: the card and the buttons come up, the thali fades in at its place when it arrives (ui.css), and the intro plays at the next open instead.
// A tap anywhere jumps to the end and presses nothing. Reduced motion never plays it. Web Animations API, so one call can finish every part at once.
import { nameInAt, startShownAt } from "./start";

const KEY = "gs_intro_seen";
export const INTRO_S = 4.56;            // from the thali's first frame to the last button
export const CLOSING_S = 0.81;          // the line, the card, the words and the buttons on their own (an open that goes without the intro)
export const PICTURES_WAIT_MS = 3000;   // counted from the app's first frame
const OUT = "cubic-bezier(.2,.8,.2,1)";
const INOUT = "cubic-bezier(.65,0,.35,1)";
const DISHES = ["rotis", "rice", "dal", "paneer", "raita", "salad"];
const clock = () => (typeof performance === "undefined" ? Date.now() : performance.now());

export function introSeen(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return true; }   // blocked storage: never an intro that would play on every open
}
export function markIntroSeen(): void {
  try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked: introSeen already answers true */ }
}
export function introWanted(): boolean {
  if (introSeen()) return false;
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) { markIntroSeen(); return false; }   // reduced motion: the end state at once, and never the intro later
  return true;
}

/** Every picture under el has arrived, or failed: nothing more is coming. A picture that failed is simply missing, as before. */
export function picturesSettled(el: Element | null): Promise<void> {
  const imgs = el ? [...el.querySelectorAll("img")] : [];
  return Promise.all(imgs.map((i) => new Promise<void>((done) => {
    if (i.complete) return done();
    i.addEventListener("load", () => done(), { once: true });
    i.addEventListener("error", () => done(), { once: true });
  }))).then(() => undefined);
}

/** Runs the intro on the welcome root (main.ui-welcome). Returns a clean-up that ends it; an intro that was cut off this way plays at the next open. */
export function runIntro(root: HTMLElement): () => void {
  const th = root.querySelector<HTMLElement>(".ui-thali");
  if (!th || typeof th.animate !== "function" || th.getBoundingClientRect().width === 0) { markIntroSeen(); return () => undefined; }   // no thali on this screen size: nothing to play
  const slip = root.querySelector<HTMLElement>(".ui-slip");
  const steam = th.querySelector<SVGSVGElement>(".steam");
  const wisps = steam ? [...steam.querySelectorAll<SVGPathElement>("path")] : [];
  root.setAttribute("data-intro", "wait");   // first, so only the name shows from the first frame: the style sheet holds the rest back until its turn
  slip?.setAttribute("inert", "");       // a button that cannot be seen yet cannot be pressed from the keyboard either
  const anims: Animation[] = [];
  let state: "wait" | "play" | "over" = "wait";
  let whole = true;                      // false when this open goes without the thali's build
  let cardAt: ReturnType<typeof setTimeout> | undefined;
  let playAt: ReturnType<typeof setTimeout> | undefined;
  let giveUp: ReturnType<typeof setTimeout> | undefined;
  const A = (el: Element | null | undefined, kf: Keyframe[], start: number, dur: number, easing = OUT) => {
    if (!el) return;
    anims.push((el as HTMLElement).animate(kf, { delay: start * 1000, duration: dur * 1000, easing, fill: "both" }));
  };
  const fade = [{ opacity: 0 }, { opacity: 1 }];
  const rise = (px: number) => [{ opacity: 0, transform: `translateY(${px}px)` }, { opacity: 1, transform: "none" }];
  // The line under the name, the card, the title, the Terms line and the buttons, from t seconds on.
  const closing = (t: number) => {
    A(root.querySelector(".ui-welcome-kicker"), fade, t, 0.3);
    cardAt = setTimeout(() => root.setAttribute("data-card", ""), (t + 0.1) * 1000);   // the card's surface fades in by a style rule: its colour is not reachable from here
    for (const el of root.querySelectorAll(".ui-welcome-title, .ui-welcome-sub")) A(el, rise(12), t + 0.15, 0.3);
    A(root.querySelector(".ui-welcome-terms"), fade, t + 0.3, 0.25);
    const body = root.querySelector(".ui-slip-body");
    const last = body ? [...body.children].filter((c) => !c.matches(".ui-welcome-thali, .ui-welcome-title, .ui-welcome-sub, .ui-welcome-terms")).flatMap((c) => (c.matches(".ui-ways") ? [...c.children] : [c])) : [];
    last.forEach((b, i) => A(b, rise(24), t + 0.35 + 0.08 * Math.min(i, 2), 0.3));
  };
  const over = (seen: boolean) => {
    if (state === "over") return;
    state = "over";
    clearTimeout(cardAt); clearTimeout(playAt); clearTimeout(giveUp);
    if (seen) markIntroSeen();
    root.removeAttribute("data-intro"); root.removeAttribute("data-card"); slip?.removeAttribute("inert");
    root.removeEventListener("click", skip, true);
    for (const a of anims) { try { a.finish(); a.cancel(); } catch { /* already gone */ } }   // the end state is the plain styles, so nothing is left moving
    for (const p of wisps) p.style.strokeDasharray = "";
  };
  const play = () => {
    if (state !== "wait") return;
    state = "play";
    // Centre stage: the thali starts in the middle of the screen at about 70 % of its width, clear of the name, then glides to its place (3.40 to 3.90 s).
    const r = th.getBoundingClientRect();
    const k = Math.min(1.32, (innerWidth * 0.7) / Math.max(1, r.width));
    const head = root.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const dx = innerWidth / 2 - (r.left + r.width / 2);
    const dy = Math.max(innerHeight * 0.45, head + 12 + (r.height * k) / 2) - (r.top + r.height / 2);
    const centre = `translate(${dx}px, ${dy}px) scale(${k})`;
    A(th, [{ transform: centre }, { transform: centre, offset: 3.4 / 3.9, easing: INOUT }, { transform: "none" }], 0, 3.9, "linear");
    // The plate fades in as it turns into place, 0.10 to 0.70 s; the dishes from 0.70 s, one every 0.26 s, 0.38 s each with a small overshoot.
    A(th.querySelector(".p"), [{ opacity: 0, transform: "scale(.6) rotate(-25deg)" }, { opacity: 1, transform: "scale(1.03) rotate(0deg)", offset: 0.75 }, { opacity: 1, transform: "none" }], 0.1, 0.6);
    DISHES.forEach((d, i) => A(th.querySelector(`.${d}`), [{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { opacity: 1, transform: "none" }], 0.7 + 0.26 * i, 0.38));
    // Steam 2.30 to 3.10 s: the wisps draw upward, rise 14 px and fade in, 0.12 s apart. Then still.
    A(steam, [{ transform: "translateY(14px)" }, { transform: "none" }], 2.3, 0.8);
    wisps.forEach((p, i) => {
      const len = Math.ceil(p.getTotalLength?.() ?? 80);
      p.style.strokeDasharray = `${len}`;
      A(p, [{ opacity: 0, strokeDashoffset: `${len}` }, { opacity: 1, strokeDashoffset: "0" }], 2.3 + 0.12 * i, 0.56);
    });
    closing(3.75);
    root.setAttribute("data-intro", "play");   // the thali is let go only now, with every part already held by its own animation
    void Promise.all(anims.map((a) => a.finished)).then(() => over(true), () => undefined);
  };
  // The pictures did not come in time: no build-up for this open. The thali is still held back by its own rule until its pictures are here.
  const drop = () => {
    if (state !== "wait") return;
    state = "play"; whole = false;
    closing(0);
    root.setAttribute("data-intro", "drop");
    void Promise.all(anims.map((a) => a.finished)).then(() => over(false), () => undefined);
  };
  // A tap anywhere before the end jumps to the end, and never presses a button the person could not see yet.
  const skip = (e: Event) => { if (state === "over") return; e.preventDefault(); e.stopPropagation(); over(whole); };
  root.addEventListener("click", skip, true);
  giveUp = setTimeout(drop, Math.max(0, startShownAt() + PICTURES_WAIT_MS - clock()));
  void picturesSettled(th).then(() => { if (state === "wait") playAt = setTimeout(play, Math.max(0, nameInAt() - clock())); });
  return () => over(false);
}
