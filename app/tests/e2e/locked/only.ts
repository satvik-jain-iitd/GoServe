// One known element whose own line differs by machine. The element stays visible and measured. Only its own line, built from what was measured
// inside it, is let through, and only while its text, type, place and size stay inside the bounds written at the call.
import { expect, type Locator, type Page } from "@playwright/test";
import { measure, type Box } from "./locked";

export type Own = { text: string; night: boolean; font: [size: number, weight: string, family: string]; words: [min: Box, max: Box]; drawn?: Box; plate?: [min: Box, max: Box] };
// Fixed styles, not read from the app under test. Ink of day and night and the tag's white or navy ground, 1 px edge, 6 px corner, no shadow:
// approved drawings refs v3-009-d/n and v3b-009-360 (tag), the price rows of ai-a-menu-d/n and nt-032-dish-d/n (ink). The same text styles
// were measured on Linux in CI run 52871894826.
export const INK = { day: "38,53,40", night: "232,236,245" }, TAG = { day: { bg: "255,255,255", edge: "225,230,221" }, night: { bg: "20,28,46", edge: "94,107,136" } }, CORNER = "6px/6px";
const say = (b: Box) => `${Math.round(b[0])},${Math.round(b[1])} ${Math.round(b[2])}×${Math.round(b[3])}`;   // as compare() writes it
export const exact = (line: string) => new RegExp(`^${line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
const inside = (b: Box, [min, max]: [Box, Box], what: string) => b.forEach((v, i) => { expect(v, `${what}: ${say(b)} is out of bounds`).toBeGreaterThanOrEqual(min[i]); expect(v, `${what}: ${say(b)} is out of bounds`).toBeLessThanOrEqual(max[i]); });

export type Lines = { known: RegExp[]; still: () => Promise<void> };
export const V3B_MISSING = "box missing: 224,172 118×24 ground 255,255,255/1 edge 1 225,230,221|1 225,230,221|1 225,230,221|1 225,230,221";
export async function ownLines(page: Page, one: Locator, o: Own): Promise<Lines> {
  const lines = await read(page, one, o);
  // locked() measures again after this check: the same must still hold then, or what was let through was not what was checked
  return { known: lines.map(exact), still: async () => expect(await read(page, one, o), `${o.text}: still as it was checked`).toEqual(lines) };
}
async function read(page: Page, one: Locator, o: Own): Promise<string[]> {
  await expect(one).toHaveCount(1);
  await expect(one).toBeVisible();
  await expect(one).toHaveText(o.text);
  const r = (await one.boundingBox())!, m = await measure(page), mode = o.night ? "night" : "day";
  const within = (b: Box) => b[0] >= r.x - 1 && b[1] >= r.y - 1 && b[0] + b[2] <= r.x + r.width + 1 && b[1] + b[3] <= r.y + r.height + 1;
  const words = m.text.filter((t) => t.x === o.text && within(t.b));
  expect(words, `${o.text}: measured once inside its element`).toHaveLength(1);
  const here = await one.evaluate((el, text) => {
    let opacity = 1;
    for (let e: Element | null = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    const at = el.getBoundingClientRect();
    const twins = [...document.body.querySelectorAll("*")].filter((e) => {
      if (e.contains(el) || el.contains(e) || e.textContent?.trim() !== text) return false;
      const q = e.getBoundingClientRect();
      return Math.abs(q.x - at.x) <= 1 && Math.abs(q.y - at.y) <= 1;
    }).length;
    return { opacity, twins };
  }, o.text);
  expect(here.opacity, `${o.text}: full opacity, with every parent`).toBe(1);
  expect(here.twins, `${o.text}: one element with these words in this place`).toBe(0);
  expect(words[0].f, `${o.text}: type and text colour`).toEqual([...o.font, INK[mode], 1]);
  const b = words[0].b;
  inside(b, o.words, o.text);
  expect(m.text.filter((t) => t.x === o.text && say(t.b) === say(b)), `${o.text}: one measurement for this line`).toHaveLength(1);
  // words the drawing has elsewhere: compare() says "moved", with this distance; else "extra"
  const d = o.drawn?.map((v, i) => Math.round((b[i] - v) * 10) / 10);
  const lines = [d ? `words moved: “${o.text}” by ${d[0]},${Math.round((d[1] + d[3] / 2) * 10) / 10} (should be at ${say(o.drawn!)})` : `words extra: “${o.text}” at ${say(b)}`];
  if (o.plate) {
    const boxLine = (g: (typeof m.boxes)[number]) => `box extra: ${say(g.c)} ground ${g.bg || "none"}/${g.a} edge ${g.bd || "none"}`;
    const plates = m.boxes.filter((g) => [r.x, r.y, r.width, r.height].every((v, i) => Math.abs(v - g.c[i]) <= 1));
    expect(plates, `${o.text}: one painted box`).toHaveLength(1);
    const g = plates[0];
    expect([g.bg, g.a], `${o.text}: tag ground`).toEqual([TAG[mode].bg, 1]);
    expect(g.bd, `${o.text}: tag edge`).toBe(Array(4).fill(`1 ${TAG[mode].edge}`).join("|"));
    expect(g.rad, `${o.text}: tag corner`).toBe(CORNER);
    expect(g.sh, `${o.text}: tag shadow`).toBe("");
    inside(g.c, o.plate, o.text);
    expect(m.boxes.filter((x) => boxLine(x) === boxLine(g)), `${o.text}: one box for this line`).toHaveLength(1);
    lines.push(boxLine(g));
  }
  return lines;
}

// The kitchen's name tag on the map (the drawing's map is a sample, so the app's tag stands where the test's kitchen is).
export const tagLines = (page: Page, night: boolean, x: number, y: number, drawn?: Box) => ownLines(page, page.locator("span.gs-kitchen-tag"), { text: "GoServe Kitchen", night, font: [12, "600", "Helvetica Neue"], drawn,
  words: [[x + 9, y + 4, 96, 13], [x + 11, y + 6, 99, 16]], plate: [[x - 1, y - 1, 116, 23], [x + 1, y + 1, 119, 25]] });
