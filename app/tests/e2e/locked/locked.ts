// The locked design (owner, 24 Dec 2026): every approved drawing was measured once and its measurements stand in refs/, by the name of the picture on the board. A spec brings the app to the same moment
// and calls `locked(page, "<name>")`: the same words in the same place, size and colour, the same buttons, the same boxes. Nothing missing, nothing extra.
// A difference that the owner knows of is written at the call (`known`), with its reason; it also stands in the build's list of deviations.
import { expect, type Page } from "@playwright/test";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export type Box = [number, number, number, number];
export type Text = { x: string; b: Box; f: [size: number, weight: string, family: string, colour: string, alpha: number]; cut?: 1 };
export type Painted = { b: Box; c: Box; bg: string; a: number; bd: string; rad: string; sh: string; im: 0 | 1; ctl?: 1 };
export type Pic = { k: "img" | "svg"; b: Box; c: Box; src?: string; col?: string };
export type Control = { t: string; r: string; n: string; b: Box; off: boolean };
export type Measured = { w: number; h: number; theme: string; text: Text[]; boxes: Painted[]; pics: Pic[]; ctl: Control[] };

export const TOLERANCE = 4;   // px, for place and size
const here = import.meta.dirname;
const MEASURE = readFileSync(resolve(here, "measure.page.js"), "utf8");
export const measure = (page: Page): Promise<Measured> => page.evaluate(`${MEASURE};window.__gsMeasure()`) as Promise<Measured>;
let all: Record<string, Measured> | null = null;
/** The measurements of one approved drawing, by its name on the board. */
export const ref = (name: string): Measured | undefined => (all ??= Object.assign({}, ...readdirSync(resolve(here, "refs")).map((f) => JSON.parse(readFileSync(resolve(here, "refs", f), "utf8")))) as Record<string, Measured>)[name];

const off = (a: Box, b: Box) => a.map((v, i) => Math.round((b[i] - v) * 10) / 10) as Box;
const far = (d: Box, tol = TOLERANCE) => d.some((v) => Math.abs(v) > tol);
const dist = (a: Box, b: Box) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + (Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3])) / 2;
const hue = (a: string, b: string) => { const [x, y] = [a, b].map((c) => c.split(",").map(Number)); return a === b ? 0 : !a || !b ? 999 : Math.max(...x.map((v, i) => Math.abs(v - y[i]))); };
const COLOUR = 6;   // of 255: the same colour written another way
const say = (b: Box) => `${Math.round(b[0])},${Math.round(b[1])} ${Math.round(b[2])}×${Math.round(b[3])}`;

export type Options = {
  alias?: Record<string, string>;   // the drawing's sample word → the word the test's data gives
  known?: RegExp[];                 // differences the owner knows of, each with its reason beside it
  blur?: boolean;                   // the drawing shows the field at rest; in the app the cursor waits in it (CR-0017, CR-0020)
  below?: number; above?: number;   // compare only what stands below / above this y
};

/** Every difference between an approved drawing and the app, in words. Empty: the screen is the drawing. */
export function compare(want: Measured, got: Measured, o: Options = {}): string[] {
  const out: string[] = [];
  const inside = (b: Box) => (o.below === undefined || b[1] >= o.below) && (o.above === undefined || b[1] + b[3] <= o.above);
  // words
  const left = got.text.map((t, i) => ({ t, i })), used = new Set<number>();
  for (const w of want.text) {
    if (!inside(w.b)) continue;
    const words = o.alias?.[w.x] ?? w.x;
    const best = left.filter(({ t, i }) => !used.has(i) && t.x === words).sort((p, q) => dist(w.b, p.t.b) - dist(w.b, q.t.b))[0];
    if (!best) { if (!w.cut) out.push(`words missing: “${words}” at ${say(w.b)}`); continue; }
    used.add(best.i);
    const a = best.t, d = off(w.b, a.b);
    if (w.cut || a.cut) continue;
    // the line box may be taller or shorter than the letters: its middle counts, not its top
    const mid = Math.round((d[1] + d[3] / 2) * 10) / 10, centre = Math.abs(d[0] + d[2] / 2);
    if (Math.abs(mid) > TOLERANCE || (Math.abs(d[0]) > TOLERANCE && centre > TOLERANCE)) out.push(`words moved: “${w.x}” by ${d[0]},${mid} (should be at ${say(w.b)})`);
    if (words === w.x && Math.abs(d[2]) > TOLERANCE + w.b[2] * 0.02) out.push(`words wider: “${w.x}” ${w.b[2]} → ${a.b[2]}`);
    if (Math.abs(w.f[0] - a.f[0]) > 0.5) out.push(`type size: “${w.x}” ${w.f[0]} → ${a.f[0]}`);
    if (w.f[1] !== a.f[1]) out.push(`weight: “${w.x}” ${w.f[1]} → ${a.f[1]}`);
    if (w.f[2] !== a.f[2]) out.push(`typeface: “${w.x}” ${w.f[2]} → ${a.f[2]}`);
    if (hue(w.f[3], a.f[3]) > COLOUR || Math.abs(w.f[4] - a.f[4]) > 0.15) out.push(`colour: “${w.x}” ${w.f[3]}/${w.f[4]} → ${a.f[3]}/${a.f[4]}`);
  }
  for (const { t, i } of left) if (!used.has(i) && !t.cut && inside(t.b)) out.push(`words extra: “${t.x}” at ${say(t.b)}`);
  // painted boxes: a ground, an edge, a corner. A box that nobody can see (no edge, the ground of what is under it) does not count.
  const holds = (p: Box, b: Box) => p[0] <= b[0] + 1 && p[1] <= b[1] + 1 && p[0] + p[2] >= b[0] + b[2] - 1 && p[1] + p[3] >= b[1] + b[3] - 1;
  const boxes = (m: Measured) => m.boxes.filter((b, i) => {
    if (!inside(b.c) || b.c[2] * b.c[3] <= 12 || (b.b[2] >= m.w - 1 && b.b[3] >= m.h - 80 && !b.sh)) return false;
    if (b.bd || b.sh || b.im) return true;
    if (!b.bg || b.a < 0.02) return false;
    const under = m.boxes.slice(0, i).filter((p) => p.bg && p.a > 0.9 && holds(p.c, b.c)).pop();
    return !(b.a > 0.9 && under && !under.im && hue(under.bg, b.bg) <= COLOUR);
  });
  // what is seen of a box that another one covers almost whole (a field inside its frame) is the ground of the one on top
  const face = (m: Measured, b: Painted) => { const top = m.boxes.slice(m.boxes.indexOf(b) + 1).find((p) => p.bg && p.a > 0.9 && !p.im && holds(b.c, p.c) && p.c[2] * p.c[3] > 0.85 * b.c[2] * b.c[3]); return top ? { bg: top.bg, a: top.a } : { bg: b.bg, a: b.a }; };
  const mine = boxes(got), taken = new Set<number>();
  for (const w of boxes(want)) {
    if (!w.bg && !w.bd) continue;
    let best = -1, near = Infinity;
    mine.forEach((g, i) => { if (taken.has(i) || far(off(w.c, g.c), TOLERANCE + 1)) return; const s = dist(w.c, g.c) + (hue(w.bg, g.bg) > COLOUR ? 50 : 0); if (s < near) { near = s; best = i; } });
    if (best < 0) { out.push(`box missing: ${say(w.c)} ground ${w.bg || "none"}/${w.a} edge ${w.bd || "none"}`); continue; }
    const g = mine[best]; taken.add(best);
    const f = face(want, w), h = face(got, g);
    if (f.bg && (hue(f.bg, h.bg) > COLOUR || Math.abs(f.a - h.a) > 0.15)) out.push(`ground: ${say(w.c)} ${f.bg}/${f.a} → ${h.bg || "none"}/${h.a}`);
    const edge = (s: string) => [...new Set(s.split("|").filter(Boolean).map((e) => e.split(" ")[1]))].sort().join(" ");
    if (edge(w.bd) !== edge(g.bd) && (w.bd || g.bd) && hue(edge(w.bd).split(" ")[0] ?? "", edge(g.bd).split(" ")[0] ?? "") > COLOUR) out.push(`edge: ${say(w.c)} ${w.bd || "none"} → ${g.bd || "none"}`);
    const corner = (s: string) => s.split("/").map((v) => (v.endsWith("%") ? 99 : Math.min(parseFloat(v), 40)));
    if (corner(w.rad).some((v, i) => Math.abs(v - corner(g.rad)[i]) > 2)) out.push(`corner: ${say(w.c)} ${w.rad} → ${g.rad}`);
  }
  mine.forEach((g, i) => { if (!taken.has(i) && g.c[3] > 4 && (g.bg || g.bd) && !want.boxes.some((w) => !far(off(w.c, g.c), TOLERANCE + 1))) out.push(`box extra: ${say(g.c)} ground ${g.bg || "none"}/${g.a} edge ${g.bd || "none"}`); });
  // pictures and icons
  const pics = got.pics.filter((p) => inside(p.c)), seen = new Set<number>();
  for (const w of want.pics.filter((p) => inside(p.c))) {
    let best = -1, near = Infinity;
    pics.forEach((g, i) => { const d = w.k === "img" ? dist(w.c, g.c) : dist(w.b, g.b); if (!seen.has(i) && g.k === w.k && d < near) { near = d; best = i; } });
    if (best < 0 || near > 24) { out.push(`${w.k === "img" ? "photo" : "icon"} missing: ${say(w.c)}`); continue; }
    seen.add(best); const g = pics[best];
    if (far(off(w.k === "img" ? w.c : w.b, w.k === "img" ? g.c : g.b))) out.push(`${w.k === "img" ? "photo" : "icon"} moved: ${say(w.k === "img" ? w.c : w.b)} → ${say(w.k === "img" ? g.c : g.b)}`);
    if (w.k === "svg" && w.col && g.col && hue(w.col, g.col) > COLOUR) out.push(`icon colour: ${say(w.b)} ${w.col} → ${g.col}`);
  }
  pics.forEach((g, i) => { if (!seen.has(i)) out.push(`${g.k === "img" ? "photo" : "icon"} extra: ${say(g.c)}`); });
  // buttons, fields and links: none missing, none extra
  const ctl = got.ctl.filter((c) => inside(c.b)), hit = new Set<number>();
  for (const w of want.ctl.filter((c) => inside(c.b))) {
    let best = -1, near = Infinity;
    ctl.forEach((g, i) => { if (!hit.has(i) && dist(w.b, g.b) < near) { near = dist(w.b, g.b); best = i; } });
    if (best < 0 || near > 40) { out.push(`button missing: “${w.n}” ${say(w.b)}`); continue; }
    hit.add(best);
  }
  ctl.forEach((g, i) => { if (!hit.has(i)) out.push(`button extra: “${g.n}” ${say(g.b)}`); });
  return out.filter((l) => !(o.known ?? []).some((r) => r.test(l)));
}

// Diagnostic only (GS-WEB-018I): font state and the label's geometry, read in the same evaluation as the measurement.
const SNAP = `() => {
  const faces = [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, style: f.style, status: f.status, unicodeRange: f.unicodeRange.slice(0, 60) }));
  const t = [...document.querySelectorAll("*")].find((e) => e.childNodes.length === 1 && e.childNodes[0].nodeType === 3 && e.textContent?.trim() === "Rent for a month");
  let text = null;
  if (t) {
    const node = t.childNodes[0], r = document.createRange();
    r.selectNodeContents(node);
    const whole = r.getBoundingClientRect();
    const perChar = [];
    for (let i = 0; i < node.data.length; i++) { r.setStart(node, i); r.setEnd(node, i + 1); const q = r.getClientRects(); const b = q[q.length - 1]; perChar.push(b ? [+b.left.toFixed(2), +b.width.toFixed(2)] : null); }
    const cs = getComputedStyle(t);
    text = { tag: t.tagName, parentTag: t.parentElement ? t.parentElement.tagName : null, whole: [+whole.left.toFixed(2), +whole.width.toFixed(2)], perChar,
      fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing, wordSpacing: cs.wordSpacing,
      fontStretch: cs.fontStretch, fontVariationSettings: cs.fontVariationSettings, fontOpticalSizing: cs.fontOpticalSizing, fontSynthesis: cs.fontSynthesis,
      fontKerning: cs.fontKerning, textSizeAdjust: cs.textSizeAdjust, zoom: cs.zoom, transform: cs.transform };
  }
  return { status: document.fonts.status, faces, text };
}`;

/** The same measurement as measure(), with the font snapshot read just before and just after it, in one browser evaluation. */
const measureProbe = (page: Page) => page.evaluate(`(() => { const snap = ${SNAP}; ${MEASURE}; const before = snap(); const m = window.__gsMeasure(); const after = snap(); return { before, m, after }; })()`) as Promise<{ before: unknown; m: Measured; after: unknown }>;

/** Platform fonts that the browser really painted the label with (CDP), read as close to the measurement as the call allows. */
async function platformFontsOf(cdp: any): Promise<unknown> {
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const walk = (n: any): any[] => [n, ...(n.children ?? []).flatMap(walk)];
  const hit = walk(root).find((n) => n.nodeType === 3 && n.nodeValue?.trim() === "Rent for a month");
  return hit?.parentId ? cdp.send("CSS.getPlatformFontsForNode", { nodeId: hit.parentId }) : null;
}

/** The app stands at the drawing's moment: measure it and compare. With LOCKED_DIR set, the app's picture and measurements are kept there for the eye. */
export async function locked(page: Page, name: string, o: Options = {}): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  if (o.blur) { await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.waitForTimeout(150); }
  const dir = process.env.LOCKED_DIR;
  const diag = !!dir && process.env.LOCKED_FONT_DIAG === "1";
  // Diagnostic (GS-WEB-018I): the baseline is read in one browser evaluation, with the font state read just before and after it.
  // With the flag off, this is the same single measurement as before.
  const probe = diag ? await measureProbe(page) : null;
  const got = probe ? probe.m : await measure(page);
  if (dir) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${name}.png` }); writeFileSync(`${dir}/${name}.json`, JSON.stringify(got)); }
  if (diag) {
    // Explicit font load and two animation frames come only after the baseline above is written; the assertion below still uses the baseline.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const baseline = { ...probe!, platformFonts: await platformFontsOf(cdp) };
    await page.evaluate(async () => { await document.fonts.load('600 15px "Anek Latin"', "Rent for a month"); await document.fonts.ready; });
    const afterLoad = await measureProbe(page);
    const afterLoadFonts = await platformFontsOf(cdp);
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const afterTwoRaf = await measureProbe(page);
    const afterTwoRafFonts = await platformFontsOf(cdp);
    const resourceTiming = await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /\.(woff2|ttf)(\?|$)/.test(e.name)).map((e) => {
      const r = e as PerformanceResourceTiming;
      return { name: r.name.split("/").pop(), initiatorType: r.initiatorType, startTime: Math.round(r.startTime), duration: Math.round(r.duration), transferSize: r.transferSize, responseStatus: (r as any).responseStatus ?? null };
    }));
    const browserVersion = page.context().browser()?.version() ?? null;
    const dpr = await page.evaluate(() => devicePixelRatio);
    const stages = {
      "baseline": baseline,
      "afterFontLoad": { ...afterLoad, platformFonts: afterLoadFonts },
      "afterTwoRaf": { ...afterTwoRaf, platformFonts: afterTwoRafFonts },
    };
    writeFileSync(`${dir}/${name}-font-probe.json`, JSON.stringify({ browserVersion, dpr, resourceTiming, stages }, null, 2));
    await cdp.detach();
  }
  const want = ref(name);
  if (!want) throw new Error(`no approved drawing is measured under the name ${name}`);
  const lines = compare(want, got, o);
  if (dir) writeFileSync(`${dir}/${name}.txt`, lines.map((l) => `${l}\n`).join(""));
  expect.soft(lines, `${name}: the app against the approved drawing`).toEqual([]);
}
