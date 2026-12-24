// CR-0080: the opening of the customer app, over the screen that comes next (lib/opening.ts holds the film). It waits on the still logo while the first checks run; a tap goes
// straight on; with reduce motion the logo cross-fades into the screen. No answer for 4 s: two lines and Try again show under the logo (CR-0001, CR-0045, CR-0046).
import { useLayoutEffect, useRef, useState } from "react";
import { COLOURS, CUES, clockAt, frame, logoAt, takeOver, type Film, type Goal, type Stage } from "../lib/opening";
import { foodUrl } from "./Ask";

const SKIP_MS = 200, LOGO_MS = 1000, HELD_MS = 3000;
const Mark = ({ c, g }: { c: string; g: string }) => (
  <>
    <circle cx="0" cy="-1" r="56" fill="none" stroke={c} strokeWidth="5.400" />
    <path fill={c} d="M-22-29H22L28-20V22L23.500 28H-23.500L-28 22V-20z" />
    <path fill={g} d="M-10-24.500H10V-20H-10zM-17.500-9.500h2.600v10h2.600v-10h2.600v10h2.600v-10h2.600V4c0 3-1.600 5-3.500 5.800V28h-7V9.800c-1.900-.8-3.500-2.800-3.500-5.800zM9.500-10a7.800 10 0 0 1 3 19.200V28h-6V9.200a7.800 10 0 0 1 3-19.200z" />
  </>
);
/** The photo and the coloured top of the screen under the film. null: that screen has none (an order on its way), so the film leaves softly from the logo. */
function goalOf(film: HTMLElement): (Goal & { src: string }) | null {
  const under = [...document.querySelectorAll<HTMLElement>("[data-open-photo]")].find((e) => !film.contains(e) && e.getBoundingClientRect().height > 40), top = [...document.querySelectorAll<HTMLElement>("[data-open-top]")].find((e) => !film.contains(e));
  if (!under || !top) return null;
  const r = under.getBoundingClientRect(), o = film.getBoundingClientRect(), img = [...under.querySelectorAll("img")].find((i) => i.classList.contains("on")) ?? under.querySelector("img");
  return { card: { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, r: parseFloat(getComputedStyle(under).borderTopLeftRadius) || 10 }, top: top.getBoundingClientRect().bottom - o.top, src: img?.currentSrc || img?.src || foodUrl("tadka") };
}

/** Read while the page's own logo still stands: it goes in the same moment as the film comes. */
function pageLogo(): { ms: number; strength: number } | null {
  if (typeof document === "undefined") return null;
  const w = window as { gsFirst?: number }, img = document.querySelector("img.gs-first"), at = w.gsFirst;
  delete w.gsFirst;
  return img && at !== undefined ? { ms: performance.now() - at, strength: Number(getComputedStyle(img).opacity) } : null;
}

type Props = { quick?: boolean; film: Film; ready: boolean; stalled?: boolean; onRetry?: () => void; onPlay?: () => void; onDone: () => void };   // onPlay: the film has left the logo (the first open is used up)
export function Opening({ quick, film, ready, stalled, onRetry, onPlay, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [logoNow] = useState(pageLogo);
  const now = useRef({ ready, stalled, onPlay, onDone }); now.current = { ready, stalled, onPlay, onDone };
  const skip = useRef(!!quick), finger = useRef(0);   // when the finger went down; 0: it is up
  const up = () => { requestAnimationFrame(() => requestAnimationFrame(() => { finger.current = 0; })); };   // the click comes just after the finger
  const night = typeof document !== "undefined" && document.documentElement.dataset.theme === "night";
  const c = night ? COLOURS.night : COLOURS.day;
  // Before the first paint: the page's own logo (index.html) has just gone, and the film's must stand in its place in the same frame.
  useLayoutEffect(() => {
    const el = root.current!;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const box = el.getBoundingClientRect(), stage: Stage = { w: box.width || innerWidth, h: box.height || innerHeight, night };
    const parts = Object.fromEntries([...el.querySelectorAll<HTMLElement | SVGElement>("[data-p]")].map((e) => [e.dataset.p!, e]));
    parts.film = el;
    const put = (t: number, goal: Goal) => { for (const [k, v] of Object.entries(frame(film, t, stage, goal))) { const e = parts[k]; if (!e) continue; const { d, fill, ...css } = v; if (d) e.setAttribute("d", String(d)); if (fill) e.setAttribute("fill", String(fill)); Object.assign(e.style, Object.fromEntries(Object.entries(css).map(([n, x]) => [n, String(x)]))); } };
    const none: Goal = { card: { x: 20, y: 109, w: stage.w - 40, h: stage.h - 231, r: 10 }, top: 128 };
    const hold = CUES[film].let[0], logos = [...el.querySelectorAll<HTMLImageElement>(".ui-open-logo")];
    const stood = logoNow ? takeOver(film, logoNow.ms, logoNow.strength) * 1000 : 0;   // the page's logo is the beginning of the film
    let nextAt: number | null = null, start = performance.now() - stood, raf = 0, readyAt: number | null = null, goal: Goal | null = null, fade: number | null = null, over = false;
    // The finger that skipped the film may still be down when the film has gone: it stays, clear, until the finger is up, so that the tap presses nothing under it.
    const end = () => { if (over) return; if (finger.current && performance.now() - finger.current < HELD_MS) { raf = requestAnimationFrame(end); return; } over = true; now.current.onDone(); };
    const run = (n: number) => {
      if (skip.current && now.current.ready && fade === null) fade = n;   // the tap first: it works whatever is still missing
      if (now.current.ready) nextAt ??= n;
      const late = nextAt !== null && n - nextAt > LOGO_MS;   // a picture that hangs never holds the app: the next screen waits for it one second at most
      if (fade === null && readyAt === null && !late && !logos.every((i) => i.complete)) { start = n - stood; raf = requestAnimationFrame(run); return; }   // the logo is a picture: the clock starts when it is here, or has failed
      const since = Math.max(stood, n - start) / 1000;
      if (readyAt === null && now.current.ready) readyAt = since;
      if (readyAt !== null && !goal && since >= hold) {   // the next screen is drawn: where do its photo and its top stand?
        const g = goalOf(el), img = parts.photoImg as HTMLImageElement | undefined;
        if (g && img && img.src !== g.src) img.src = g.src;
        goal = g;
        if ((!g || still || skip.current) && fade === null) fade = n;
      }
      if (late && fade === null && !logos.every((i) => i.complete)) fade = n;   // no logo to film: straight on
      if (fade !== null) {
        now.current.onPlay?.();
        const p = Math.min(1, (n - fade) / SKIP_MS);
        el.style.opacity = String(1 - p);
        if (p >= 1) return end();
        raf = requestAnimationFrame(run);
        return;
      }
      const t = clockAt(film, since, readyAt);
      if (t > hold) now.current.onPlay?.();
      put(t, goal ?? none);
      if (t >= CUES[film].end) return end();
      raf = requestAnimationFrame(run);
    };
    put(stood / 1000, none);
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [film]);   // eslint-disable-line react-hooks/exhaustive-deps
  const logo = logoAt({ w: Math.min(innerWidth, 512), h: innerHeight, night });
  const at = { left: logo.x, top: logo.y, width: logo.w, height: logo.h };
  return (
    <div ref={root} className="ui-open" style={{ background: c.page }} onPointerDown={() => { if (!now.current.stalled) { skip.current = true; finger.current = performance.now(); } }} onPointerUp={up} onPointerCancel={up}>
      <div role="status" aria-label="Loading" className="sr-only" data-of="start" />
      <div className="ui-open-top" data-p="top" style={{ background: c.top }} />
      {film === "box" && <div className="ui-open-shadow" data-p="shadow" />}
      <svg className="ui-open-pin" data-p="pin" viewBox="-80 -80 160 230" aria-hidden="true">
        {film === "pin" ? <path data-p="pinShape" d="M0-79.500A79.500 79.500 0 0 1 67.500 42L4 149 -67.500 42A79.500 79.500 0 0 1 0-79.500z" fill={c.pin} /> : <><circle r="79.500" fill={c.pin} /><path data-p="tail" fill={c.pin} /></>}
        <g data-p="mark"><Mark c={c.mark} g={c.pin} /></g>
      </svg>
      {film === "pin" ? <><div className="ui-open-photo" data-p="photo"><img data-p="photoImg" src={foodUrl("tadka")} alt="" /></div><div className="ui-open-ring" data-p="ring" /></> : (
        <>
          <div className="ui-open-scene" data-p="scene"><div className="ui-open-box" data-p="box">
            <div className="ui-open-floor" data-p="floor"><img src={foodUrl("tray")} alt="" /><i data-p="floorDark" /></div>
            <i className="wb" data-p="wallBack" style={{ background: c.wall }} /><i className="wl" data-p="wallLeft" style={{ background: c.wall2 }} /><i className="wr" data-p="wallRight" style={{ background: c.wall2 }} /><i className="wf" data-p="wallFront" style={{ background: c.front }} />
            <div className="ui-open-lid" data-p="lid"><div data-p="lidOut" style={{ background: c.pin }}><svg data-p="lidMark" viewBox="-80 -80 160 160" aria-hidden="true"><Mark c={c.mark} g={c.pin} /></svg></div><div className="in" data-p="lidIn" style={{ background: c.top }} /></div>
          </div></div>
          <div className="ui-open-steam"><i data-p="steam0" /><i data-p="steam1" /><i data-p="steam2" /></div>
        </>
      )}
      <img className="ui-open-logo letters" data-p="letters" style={at} src={night ? "/brand/lockup-night.webp" : "/brand/lockup-day.webp"} alt="GoServe" />
      <img className="ui-open-logo pin" data-p="logoPin" style={at} src={night ? "/brand/lockup-night.webp" : "/brand/lockup-day.webp"} alt="" />
      {stalled && onRetry && (
        <div className="ui-open-more" style={{ top: logo.y + logo.h + 24 }}>
          <div role="alert"><p className="ui-offline-title">This is taking longer than usual.</p><p className="ui-offline-line">Check your network, then try again.</p></div>
          <button type="button" className="ui-btn ghost ui-touch48" onClick={onRetry}>Try again</button>
        </div>
      )}
    </div>
  );
}
