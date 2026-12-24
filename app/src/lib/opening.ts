// How the customer app opens (design review, CR-0080; owner, 23 and 24 Dec 2026). Two films, one thing moving at a time. The logo stands still in its own colours, then:
// "box", the first open on a phone, 5.0 s: the letters leave, the pin comes to the centre and becomes the lid of a box; the lid lifts, the food is inside; the open lid becomes
//   the coloured top, the food becomes the photo. "pin", every later open, 2.7 s: the plate in the pin fills with food and opens; the pin's own colour becomes the top.
// The film is drawn over the next screen, which is already there: at its end the top and the photo stand exactly where that screen has them, and only the words come in.
// These are the numbers and curves of the approved film, written for any phone size. Everything here is a plain function of the time, so a test can stop it anywhere.
export type Film = "box" | "pin";
type Span = readonly [from: number, to: number];
type Cues = { inn: Span; let: Span; pin: Span; words: Span; end: number; food: Span; fill: Span; open: Span; lid: Span; tilt: Span; back: Span; settle: Span };
const NONE: Span = [0, 1];
export const CUES: Record<Film, Cues> = {
  box: { inn: [0, 0.6], let: [1.6, 1.9], pin: [1.85, 2.4], lid: [2.35, 2.87], tilt: [2.8, 3.2], open: [3.12, 4.05], back: [3.62, 4.12], settle: [4.05, 4.65], words: [4.62, 5], end: 5, food: NONE, fill: NONE },
  pin: { inn: [0, 0.4], let: [1, 1.2], pin: [1.15, 1.55], food: [1.5, 1.72], fill: [1.7, 2.08], open: [2.05, 2.55], words: [2.45, 2.7], end: 2.7, lid: NONE, tilt: NONE, back: NONE, settle: NONE },
};
export type Rect = { x: number; y: number; w: number; h: number; r: number };
/** What the film ends on: the photo and the height of the coloured top of the screen under it. */
export type Goal = { card: Rect; top: number };
export type Stage = { w: number; h: number; night: boolean };
export const COLOURS = {
  day: { page: "#ffffff", top: "#45654e", pin: "#45654e", mark: "#ffffff", wall: "#33503d", wall2: "#3b5944", front: "#37553f" },
  night: { page: "#0b1220", top: "#1c2740", pin: "#c8d888", mark: "#0b1220", wall: "#141d31", wall2: "#182238", front: "#a3b463" },
};

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const L = (a: number, b: number, p: number) => a + (b - a) * p;
export const part = (t: number, s: Span) => cl((t - s[0]) / (s[1] - s[0]));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3), easeIn = (p: number) => p * p * p, inOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2), sine = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p);
export const mix = (a: string, b: string, p: number) => { const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), x = h(a), y = h(b); return `rgb(${x.map((v, i) => Math.round(L(v, y[i], p))).join(",")})`; };

/** The logo at rest: 62 % of the width, at most 300 px, in the middle. head: the centre of the pin's round head. */
export function logoAt(s: Stage) {
  const w = Math.min(300, s.w * 0.619), k = w / 1477, x = (s.w - w) / 2, y = s.h / 2 - 21.5;
  return { x, y, w, h: 246 * k, head: { x: x + 1396.5 * k, y: y + 87 * k, r: 79.5 * k } };
}
export type Style = Record<string, string | number>;
/** The style of every part at time t (seconds). A part that is not named keeps what it has. */
export function frame(film: Film, t: number, s: Stage, g: Goal): Record<string, Style> {
  const c = s.night ? COLOURS.night : COLOURS.day, S = CUES[film], out: Record<string, Style> = {}, px = (n: number) => `${n}px`;
  const mid = s.w / 2, cy = s.h / 2 - 26.5, head = logoAt(s).head;
  const inn = sine(part(t, S.inn));
  out.letters = { opacity: inn * (1 - sine(part(t, S.let))) };
  out.logoPin = { opacity: t < S.pin[0] ? inn : 0 };
  const a = inOut(part(t, S.pin)), x = L(head.x, mid, a), y = L(head.y, cy, a);
  let r = L(head.r, 74, a);
  const pin = (on: boolean) => { const u = (2 * r * 80) / 79.5; out.pin = { display: on ? "block" : "none", left: px(x - u / 2), top: px(y - u / 2), width: px(u), height: px((u * 230) / 160) }; };
  const card = g.card;
  if (film === "pin") {
    const f = part(t, S.fill), m = inOut(part(t, S.open)), fd = sine(part(t, S.food)), far = Math.hypot(s.w, s.h) * 0.76;
    if (f > 0) r = L(74, far, easeIn(f) * 0.5 + f * f * 0.5);
    pin(t >= S.pin[0] && f < 1);
    out.pinShape = { fill: s.night ? mix(c.pin, c.top, part(f, [0.02, 0.34])) : c.pin };
    out.mark = { opacity: 1 - fd };
    const bx = L(mid, 20, Math.pow(m, 1.6)), by = L(110, 20, Math.pow(m, 1.3));
    out.top = { display: f >= 1 ? "block" : "none", left: 0, top: 0, width: px(s.w), height: px(L(s.h + 60, g.top, m)), borderRadius: `0 0 ${bx}px ${bx}px / 0 0 ${by}px ${by}px` };
    const R = L((74 * 56) / 79.5, 150, inOut(f)), py = y - (f > 0 ? 0 : r / 79.5), X = L(x - R, card.x, m), Y = L(py - R, card.y, m), W = L(2 * R, card.w, m), H = L(2 * R, card.h, m), rr = m <= 0 ? R : L(Math.min(W, H) / 2, card.r, Math.pow(m, 0.8));
    out.photo = { left: px(X), top: px(Y), width: px(W), height: px(H), borderRadius: px(rr), opacity: fd };
    out.photoImg = { transform: `scale(${L(1.12, 1, m)})` };
    const b = (5.4 * 74) / 79.5;
    out.ring = { left: px(X - b / 2), top: px(Y - b / 2), width: px(W - b), height: px(H - b), borderRadius: px(rr), borderWidth: px(b), opacity: fd * (1 - part(m, [0.02, 0.5])), borderColor: s.night ? mix("#0b1220", "#ffde59", part(f, [0, 0.3])) : "#ffffff" };
  } else {
    const l = part(t, S.lid), tl = sine(part(t, S.tilt)), op = sine(part(t, S.open)), se = inOut(part(t, S.settle)), low = Math.min(cy + 106, s.h * 0.59);
    pin(t >= S.pin[0] && l < 0.5);   // the pin draws its tail in and its head becomes the lid
    out.tail = { d: `M67.500 42L4 ${L(149, 30, Math.min(1, l * 2))} -67.500 42z` };
    const q2 = sine(cl(l * 2 - 1)), bk = sine(part(t, S.back)), W0 = L(148, 268, q2), H0 = L(148, 236, q2), W = L(W0, card.w, se), H = L(H0, card.h, se);
    const X = L(mid, card.x + card.w / 2, se), Y = L(L(L(cy, cy + 30, tl), low, bk), card.y + card.h / 2, se), D = L(0, 64, tl) * (1 - bk), tip = L(0, 46, tl) * (1 - bk), th = 180 * op, rad = L(L(74, 9, q2), card.r, se);
    out.scene = { display: l >= 0.5 ? "block" : "none", perspectiveOrigin: `${mid}px ${Y}px` };
    out.box = { left: px(X - W / 2), top: px(Y - H / 2), width: px(W), height: px(H), transform: `rotateX(${tip}deg)` };
    const walls = D > 0.5 ? "block" : "none";
    out.wallBack = { display: walls, height: px(D) };
    out.wallFront = { display: walls, height: px(D), borderRadius: `0 0 ${rad}px ${rad}px` };
    out.wallLeft = { display: walls, width: px(D), top: px(rad * 0.4), bottom: px(rad * 0.8) };
    out.wallRight = { ...out.wallLeft };
    out.floor = { transform: `translateZ(${-D * 0.5}px)`, borderRadius: px(rad), visibility: th > 1 ? "visible" : "hidden" };
    out.floorDark = { opacity: 0.55 * (1 - part(op, [0.05, 0.6])) };
    out.lid = { transform: `rotateX(${th}deg)`, visibility: se > 0 ? "hidden" : "visible" };
    out.lidOut = { borderRadius: px(rad), filter: `brightness(${1 - 0.22 * Math.sin((Math.min(th, 90) * Math.PI) / 180)})` };
    out.lidIn = { borderRadius: px(rad), filter: `brightness(${s.night ? 1 + 0.35 * (1 - part(op, [0.5, 1])) : 1 - 0.2 * (1 - part(op, [0.5, 1]))})` };
    const mk = (L(148, 172, q2) * 80) / 79.5;
    out.lidMark = { width: px(mk), height: px(mk) };
    out.shadow = { left: px(X - W * 0.56), top: px(Y + H * 0.16), width: px(W * 1.12), height: px(H * 0.62), opacity: (s.night ? 0.6 : 0.26) * tl * (1 - bk) };
    out.top = { display: se > 0 ? "block" : "none", left: px(L(mid - 134, 0, se)), width: px(L(268, s.w, se)), top: px(L(low - 118 - 236, 0, se)), height: px(L(236, g.top, se)), borderRadius: `${L(9, 0, se)}px ${L(9, 0, se)}px ${L(9, 20, se)}px ${L(9, 20, se)}px` };
    const up = part(t, [S.open[0] + (S.open[1] - S.open[0]) * 0.35, S.settle[1]]);
    for (const i of [0, 1, 2]) { const z = cl(up * 1.25 - i * 0.12); out[`steam${i}`] = { left: px(X - 70 + i * 52), top: px(Y - 20 - z * 170), opacity: 0.6 * Math.sin(Math.PI * z), transform: `translateX(${Math.sin(z * 5 + i * 2) * 14}px) scale(${0.7 + z * 0.9})` }; }
  }
  out.film = { opacity: 1 - easeOut(part(t, S.words)) };   // the words of the screen under the film come in as the film goes; the top and the photo are the same on both
  return out;
}
/** Where the film's clock stands. It waits on the still logo until the next screen is ready (readyAt, seconds since the start), then runs on from there. */
/** The page's own logo (index.html) has stood for `ms` and shows with this strength now: at which moment of the film does it stand? Never past the moment the letters begin to leave. */
export const takeOver = (film: Film, ms: number, strength: number): number => {
  const { inn, let: leave } = CUES[film];
  if (strength >= 0.99) return Math.min(leave[0], Math.max(inn[1], ms / 1000));
  return inn[0] + (Math.acos(1 - 2 * cl(strength)) / Math.PI) * (inn[1] - inn[0]);
};
export const clockAt = (film: Film, since: number, readyAt: number | null): number => (readyAt === null ? Math.min(since, CUES[film].let[0]) : since - Math.max(0, readyAt - CUES[film].let[0]));
