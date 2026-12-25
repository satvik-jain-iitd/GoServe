// Story 1899: the frosted lip under the header (ui.css, @layer gs-glass) shows only while content has scrolled under it. Every .ui-scroll box carries
// data-scrolled (content has gone under the header) and data-more (content is still hidden below); the head lip shows from data-scrolled.
//
// Card CR-0024 (design review, goal G-02, owner 10 Dec 2026): one shared scroll cue for every app. Every box that scrolls down and hides 48 px or more
// (the main lists, the You page, sheets, the categories list, the landing, the stand-alone pages and the page itself) gets two things:
//   1. the edge shadow: 12 px on the list's side of its visible edge, as if the list goes under what it meets, while anything is below;
//   2. "See below": a 36 px strip docked on top of whatever the list meets, in that thing's colour, when the screen opens with 48 px or more below.
//      It goes after the first scroll, comes back when the screen opens again (a new box) and on the kitchen's New and Cooking when an order arrives
//      below the edge. A tap scrolls to the screen's target (data-cue-target: the tracker's delivery code), or to the first order under the edge
//      (data-cue="orders": the kitchen), or one screen down. data-cue="off": the bill while it asks about a dish; the strip would cover its total.
// A box that hides less than 48 px gets no cue (label 7): that screen is made to fit at its own turn. A box under an open dialog, sheet or a
// full-screen panel (the pin map) gets nothing. The foot lip of story 1899 is replaced by the shadow; the head lip stays.

export function edgeState(scrollTop: number, clientHeight: number, scrollHeight: number): { scrolled: boolean; more: boolean } {
  return { scrolled: scrollTop > 1, more: scrollTop + clientHeight < scrollHeight - 1 };
}

export const CUE_MIN = 48;   // px a box must hide at most before it gets any cue (label 7)
export const CUE_H = 36;     // the strip
export const SHADOW_H = 12;  // the shadow

/** What the cue of one box shows. overflow: all the box can scroll (scrollHeight - clientHeight); hidden: px below the visible end now;
 *  scrolled: the person has scrolled this box since it opened (or since a new order came, on the kitchen). */
export function cueState(overflow: number, hidden: number, scrolled: boolean): { shadow: boolean; strip: boolean } {
  if (overflow < CUE_MIN) return { shadow: false, strip: false };
  return { shadow: hidden > 1, strip: !scrolled && hidden >= CUE_MIN };
}

/** Kitchen New and Cooking: the strip comes back when the list has more orders than before and the newest one starts below the edge. */
export function orderArrived(before: number, now: number, newestTop: number, edge: number): boolean {
  return now > before && newestTop >= edge - 1;
}

type Span = { top: number; bottom: number };
/** Where a tap on "See below" scrolls the box: the named target into view, else the first item that starts under the strip, else one screen down.
 *  All positions are on the screen; the answer is the new scrollTop, kept inside what the box can scroll. */
export function tapScroll(scrollTop: number, maxScroll: number, viewTop: number, edge: number, target: Span | null, items: Span[]): number {
  const room = edge - viewTop;
  const into = (s: Span) => scrollTop + (s.bottom - s.top > room - 16 ? s.top - viewTop - 8 : s.bottom - edge + 16);
  const first = items.find((s) => s.bottom > edge - CUE_H + 1);
  const to = target ? into(target) : first ? into(first) : scrollTop + Math.round(room * 0.85);
  return Math.max(0, Math.min(maxScroll, Math.round(to)));
}

const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
type Cue = { shadow: HTMLDivElement; strip: HTMLButtonElement; scrolled: boolean; start: number; count: number; edge: number };
const cues = new Map<HTMLElement, Cue>();
const isRoot = (b: HTMLElement) => b === document.scrollingElement;
const scrollMax = (b: HTMLElement) => b.scrollHeight - (isRoot(b) ? innerHeight : b.clientHeight);

function scrollable(el: HTMLElement): boolean {
  const o = getComputedStyle(el).overflowY;
  return o === "auto" || o === "scroll";
}
function rootScrolls(): boolean {
  const r = document.scrollingElement as HTMLElement | null;
  if (!r || r.scrollHeight - innerHeight < CUE_MIN) return false;
  const h = getComputedStyle(document.documentElement).overflowY, b = getComputedStyle(document.body).overflowY;
  return h !== "hidden" && h !== "clip" && b !== "hidden" && b !== "clip";
}
// every box that can scroll down 48 px or more; the cheap height test first, the style read only for those
function boxes(): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (rootScrolls()) out.push(document.scrollingElement as HTMLElement);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  for (let n = walk.nextNode() as HTMLElement | null; n; n = walk.nextNode() as HTMLElement | null) {
    if (n.classList.contains("ui-cue") || n.scrollHeight - n.clientHeight < CUE_MIN || n.clientHeight < 60) continue;
    if (scrollable(n)) out.push(n);
  }
  return out;
}
// what covers the end of the box: a fixed bar, a sticky foot or (for a box) anything outside it; a narrow floating thing does not count
function cover(box: HTMLElement, hit: Element | null, vb: number): Element | null {
  if (!hit || hit.closest(".ui-cue")) return null;
  for (let a: Element | null = hit; a && a !== box; a = a.parentElement) {
    const p = getComputedStyle(a).position;
    if (p === "fixed" || (p === "sticky" && a.getBoundingClientRect().bottom >= vb - 4)) return a;
  }
  return !isRoot(box) && !box.contains(hit) ? hit : null;
}
// the edge: where the list visibly ends, walking up from the box's visible bottom past every bar, note or foot that lies over it. null: a full panel covers it
function edgeOf(box: HTMLElement): { edge: number; left: number; width: number } | null {
  const r = isRoot(box) ? new DOMRect(0, 0, innerWidth, innerHeight) : box.getBoundingClientRect();
  const top = Math.max(0, r.top), vb = Math.min(innerHeight, r.bottom), h = vb - top;
  if (h < 60 || r.width < 120) return null;
  const x = r.left + 4, stop = vb - Math.max(40, h * 0.6);
  let y = vb - 1;
  for (; y > stop; y -= 2) { const c = cover(box, document.elementFromPoint(x, y), vb); if (!c || c.getBoundingClientRect().width < r.width * 0.6) break; }
  if (y <= stop) return null;
  return { edge: Math.min(vb, y + 2), left: r.left, width: r.width };
}
function fillAt(x: number, y: number): string {
  for (let a: Element | null = y < innerHeight ? document.elementFromPoint(x, y) : null; a; a = a.parentElement) {
    if (a.closest(".ui-cue")) continue;
    const c = getComputedStyle(a).backgroundColor;
    if (c && c !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(c)) return c;
  }
  return "var(--md-background)";
}
function make(box: HTMLElement): Cue {
  const shadow = document.createElement("div");
  shadow.className = "ui-cue ui-cue-shadow"; shadow.setAttribute("aria-hidden", "true");
  const strip = document.createElement("button");
  strip.type = "button"; strip.className = "ui-cue ui-cue-strip";
  strip.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>See below</span>';
  const c: Cue = { shadow, strip, scrolled: false, start: isRoot(box) ? scrollY : box.scrollTop, count: box.children.length, edge: 0 };
  strip.addEventListener("click", () => {
    const view = isRoot(box) ? 0 : Math.max(0, box.getBoundingClientRect().top);
    const span = (e: Element) => { const q = e.getBoundingClientRect(); return { top: q.top, bottom: q.bottom }; };
    const t = box.querySelector("[data-cue-target]");
    const items = box.getAttribute("data-cue") === "orders" ? [...box.children].map(span) : [];
    const to = tapScroll(isRoot(box) ? scrollY : box.scrollTop, scrollMax(box), view, c.edge, t ? span(t) : null, items);
    c.scrolled = true; (isRoot(box) ? window : box).scrollTo({ top: to, behavior: still() ? "auto" : "smooth" }); soon();
  });
  (box.closest(".ui-sheet-back") ?? document.body).append(shadow, strip);   // a sheet's cue is part of the sheet's cover (fixed, full screen): it comes and goes with it
  return c;
}
function drop(box: HTMLElement) {
  const c = cues.get(box); if (!c) return;
  c.shadow.remove(); c.strip.remove(); cues.delete(box);
  box.removeAttribute("data-cue-below"); box.removeAttribute("data-cue-strip");
}

let raf = 0, rescan = true, known: HTMLElement[] = [];
function soon() { cancelAnimationFrame(raf); raf = requestAnimationFrame(mark); }
function again() { rescan = true; soon(); }   // the page changed: look for boxes again (a scroll only moves the ones already known)
function mark() {
  for (const el of document.querySelectorAll<HTMLElement>(".ui-scroll")) {
    const s = edgeState(el.scrollTop, el.clientHeight, el.scrollHeight);
    if (el.hasAttribute("data-scrolled") !== s.scrolled) el.toggleAttribute("data-scrolled", s.scrolled);
    if (el.hasAttribute("data-more") !== s.more) el.toggleAttribute("data-more", s.more);
  }
  const night = document.documentElement.getAttribute("data-theme") === "night";
  const top1 = [...document.querySelectorAll('[aria-modal="true"], .ui-sheet-back')].filter((e) => e.getClientRects().length > 0).at(-1), modal = top1?.closest(".ui-sheet-back") ?? top1;   // the one on top: a sheet over a page that is itself a dialog
  if (rescan) { known = boxes(); rescan = false; }
  const found = new Set(known.filter((b) => b.isConnected && b.getAttribute("data-cue") !== "off").filter((b) => !(modal && !modal.contains(b)) && !b.closest('[aria-hidden="true"], [inert]')));
  for (const b of [...cues.keys()]) if (!found.has(b) || !b.isConnected) drop(b);
  let lift = 0;
  const slot = document.querySelector(".ui-capsule-slot");
  for (const box of found) {
    const at = edgeOf(box);
    if (!at) { drop(box); continue; }
    const c = cues.get(box) ?? make(box); cues.set(box, c);
    const top = isRoot(box) ? scrollY : box.scrollTop, max = scrollMax(box);
    if (Math.abs(top - c.start) > 2) c.scrolled = true;
    if (box.getAttribute("data-cue") === "orders") {
      const n = box.children.length, newest = box.lastElementChild?.getBoundingClientRect().top ?? 0;
      if (orderArrived(c.count, n, newest, at.edge)) { c.scrolled = false; c.start = top; }
      c.count = n;
    }
    const vb = isRoot(box) ? innerHeight : Math.min(innerHeight, box.getBoundingClientRect().bottom), under = Math.max(0, vb - at.edge);   // the part of the box's own view under a bar or note
    const s = cueState(max + under, Math.max(0, Math.round(max - top + under)), c.scrolled);
    c.edge = at.edge;
    const dock = s.strip ? CUE_H : 0;
    box.toggleAttribute("data-cue-below", s.shadow); box.toggleAttribute("data-cue-strip", s.strip);
    Object.assign(c.shadow.style, { left: `${at.left}px`, width: `${at.width}px`, top: `${at.edge - dock - SHADOW_H}px`, display: s.shadow ? "block" : "none" });
    c.shadow.classList.toggle("is-night", night);
    Object.assign(c.strip.style, { left: `${at.left}px`, width: `${at.width}px`, top: `${at.edge - CUE_H}px`, display: s.strip ? "flex" : "none", background: s.strip ? fillAt(at.left + 4, at.edge + 2) : "" });
    if (s.strip && slot) { const q = slot.getBoundingClientRect(); if (Math.abs(q.top - at.edge) < 6 && q.left < at.left + at.width && q.right > at.left) lift = CUE_H; }
  }
  document.documentElement.style.setProperty("--gs-cue-lift", `${lift}px`);   // the live-order capsule rides above the strip
}

export function watchScrollEdges(): void {
  document.addEventListener("scroll", soon, { capture: true, passive: true });   // scroll does not bubble; capture sees every box
  window.addEventListener("resize", again);
  const ours = (n: Node) => n instanceof Element && n.closest(".ui-cue") !== null;   // the cue's own changes do not count
  new MutationObserver((list) => { if (list.some((m) => !ours(m.target) && (m.type !== "childList" || ![...m.addedNodes, ...m.removedNodes].every(ours)))) again(); })
    .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "aria-modal", "hidden", "style"] });
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  again();
}
