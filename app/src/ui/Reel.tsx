// Design review, CR-0051: the kitchen photos. Four by default, 3.2 s each, a 0.7 s soft change and a slow push-in, two lines of words and thin bars at the
// photo's foot, the running one yellow. The first photo ships inside the app, so nothing ever waits for it; a photo that has not arrived is skipped until it has.
// Reduce motion: the first photo, still. The list comes from the admin app (Welcome photos); without one the four of the app show.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { foodUrl, type Food } from "./Ask";

export type Slide = { src: string; line: string; under: string };
export const KITCHEN_SLIDES: Slide[] = [
  { src: foodUrl("tadka"), line: "Tadka, the moment you order", under: "Cooked fresh in a kitchen near you" },
  { src: foodUrl("roti"), line: "Rotis, puffed on the flame", under: "Made when you order, not before" },
  { src: foodUrl("dal"), line: "Dal, poured hot", under: "Packed while it is still steaming" },
  { src: foodUrl("tray"), line: "Packed, and on its way", under: "Hot at your door" },
];
export const SLIDE_MS = 3200;
export const FADE_MS = 700;
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The next photo that has arrived, after `at`; `at` itself when no other has. */
export function nextSlide(at: number, here: readonly boolean[]): number {
  for (let k = 1; k < here.length; k++) { const i = (at + k) % here.length; if (here[i]) return i; }
  return at;
}

export function Reel({ slides = KITCHEN_SLIDES, run = true, cap, from, mark }: { mark?: string; slides?: Slide[]; run?: boolean; cap?: ReactNode; from?: Food }) {   // mark: a small yellow word on the first photo only (Today). cap: words of the screen itself in place of the photo's own (CR-0078)
  const list = slides.length ? slides : KITCHEN_SLIDES;
  const [{ at, was }, setShow] = useState<{ at: number; was: number | null }>(() => ({ at: Math.max(0, from ? list.findIndex((p) => p.src === foodUrl(from)) : 0), was: null }));
  const here = useRef<boolean[]>([]);
  const [quiet] = useState(still);
  const moves = run && !quiet && list.length > 1;
  const count = list.length;   // story 2067: a screen makes a new list on every draw; the clock must not start again with it
  useEffect(() => {   // every 3.2 s the next photo that is here; with none here yet the same photo stays and is asked again
    if (!moves) return;
    const t = setInterval(() => setShow((v) => { const n = nextSlide(v.at, Array.from({ length: count }, (_, i) => !!here.current[i])); return n === v.at ? v : { at: n, was: v.at }; }), SLIDE_MS);
    return () => clearInterval(t);
  }, [moves, count]);
  const s = list[Math.min(at, list.length - 1)];
  return (
    <div className="ui-reel" data-open-photo="" data-moves={moves || undefined} data-turned={was !== null || undefined} aria-hidden={cap ? undefined : true}>
      {list.map((p, i) => <img key={p.src} src={p.src} alt="" loading={i === at ? "eager" : "lazy"} decoding="async" className={i === at ? "on" : i === was ? "was" : undefined} onLoad={() => { here.current[i] = true; }} />)}
      {cap ?? (s.line || s.under ? <p className="ui-reel-cap" key={at}>{s.line}{s.under && <small>{s.under}</small>}</p> : null)}
      {mark && at === 0 && <span className="ui-tag">{mark}</span>}
      {list.length > 1 && <span className="ui-reel-bars" aria-hidden="true">{list.map((p, i) => <i key={p.src} className={i === at ? "on" : i < at ? "past" : undefined}><b /></i>)}</span>}
    </div>
  );
}
