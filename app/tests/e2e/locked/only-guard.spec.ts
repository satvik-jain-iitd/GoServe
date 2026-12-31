// The whole R-B mechanism on a real page: the helper, the gate's own measure and compare.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { compare, measure, ref, type Measured } from "./locked";
import { INK, ownLines, tagLines, V3B_MISSING } from "./only";

const tag = (o: { text?: string; x?: number; w?: number; css?: string } = {}) => `<span class="gs-kitchen-tag" style="position:absolute;left:${o.x ?? 209}px;top:304px;width:${o.w ?? 117}px;height:24px;box-sizing:border-box;background:white;border:1px solid rgb(var(--edge));border-radius:6px;font:600 12px/14px 'Helvetica Neue';color:rgb(var(--ink));white-space:nowrap;padding:4px 9px;${o.css ?? ""}">${o.text ?? "GoServe Kitchen"}</span>`;
// the drawing's colours as the bare page's own variables
const VARS = `<style>:root{--ink:${INK.day};--edge:225,230,221;--paper:255,255,255}</style>`;
// Story 2052: the bare page brings its own fonts from this repository, so its widths do not depend on the machine. The helper asks for these
// family names; the tag's "Helvetica Neue" is Bricolage Grotesque here (its words are as wide as on the real screen).
// DM Mono's file is one weight, 500, as in app/src/styles/fonts.css; the page asks for 600 and the browser takes this one
const FACES = [["Helvetica Neue", "bricolage-grotesque-latin-1", "400 800"], ["DM Mono", "dm-mono-latin-3", "500"]].map(([name, file, weight]) => [name, weight, readFileSync(new URL(`../../../public/fonts/${file}.woff2`, import.meta.url)).toString("base64")]);
async function put(page: Page, html: string) {
  await page.setContent(`<body style="margin:0;width:412px;height:915px;background:gainsboro">${VARS}${html}</body>`);
  // load() rejects when a file cannot be read as a font
  await page.evaluate(async (faces) => {
    for (const [name, weight, data] of faces) document.fonts.add(await new FontFace(name, `url(data:font/woff2;base64,${data})`, { weight }).load());
    // the browser has chosen our file for the price's own signs, every font is ready, and the page is laid out again before anybody looks
    if ((await document.fonts.load("600 17px 'DM Mono'", "0123456789")).length !== 1 || !document.fonts.check("600 17px 'DM Mono'", "0123456789")) throw new Error("DM Mono is not chosen for the digits");
    await document.fonts.ready; void document.body.offsetWidth;
  }, FACES);
}
const MONO4 = [expect.stringMatching(/^own:DM Mono.*:4$/)];   // four signs, all from the repository's font, none from the machine
// which font file really drew the words
async function drawnWith(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page); await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument"), { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  return (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts.map((f) => `${f.isCustomFont ? "own" : "host"}:${f.familyName}:${f.glyphCount}`);
}
const run = async (page: Page) => { const { known } = await tagLines(page, false, 209, 304); const got = await measure(page); return compare({ ...got, text: [], boxes: [], pics: [], ctl: [] } as Measured, got, { known }); };
test.use({ actionTimeout: 1_000 });
test.describe.configure({ timeout: 60_000 });

test("the known tag alone leaves nothing", async ({ page }) => {
  await put(page, tag()); expect(await drawnWith(page, ".gs-kitchen-tag")).toEqual([expect.stringMatching(/^own:Bricolage.*:15$/)]);
  expect(await run(page)).toEqual([]);
});
for (const [what, html, why] of [["wrong text", tag({ text: "GoServe Kitchem" }), /toHaveText/], ["missing", "", /toHaveCount/], ["hidden by visibility", tag({ css: "visibility:hidden" }), /toBeVisible/], ["hidden by opacity", tag({ css: "opacity:0" }), /measured once/], ["not shown", tag({ css: "display:none" }), /toBeVisible/], ["moved 5 px", tag({ x: 214 }), /out of bounds/], ["4 px wider", tag({ w: 121 }), /out of bounds/], ["twice", tag() + tag({ x: 20 }), /toHaveCount/]] as const)
  test(`${what}: refused`, async ({ page }) => { await put(page, html); await expect(run(page)).rejects.toThrow(why); });
test("another box of the same size, and other words the same, are still reported", async ({ page }) => {
  await put(page, tag() + `<div style="position:absolute;left:20px;top:500px;width:117px;height:24px;box-sizing:border-box;background:white;border:1px solid rgb(var(--edge))"></div><p style="position:absolute;left:20px;top:600px;font:600 12px 'Helvetica Neue'">GoServe Kitchen</p>`);
  const lines = await run(page); expect(lines.filter((l) => l.startsWith("box extra: 20,500 117×24"))).toHaveLength(1); expect(lines.filter((l) => /^words extra: “GoServe Kitchen” at 20,/.test(l))).toHaveLength(1);
});
for (const [what, html] of [["wrong price", "wrong"], ["second price elsewhere", ""]] as const) test(`price, ${what}`, async ({ page }) => {
  const price = (v: string, y: number) => `<p style="position:absolute;left:28px;top:${y}px;margin:0;width:41px;height:22px;font:600 17px/22px 'DM Mono';color:rgb(var(--ink));white-space:nowrap" ${y === 795 ? 'id="one"' : ""}>${v}</p>`;
  await put(page, html ? price("9000", 795) : price("1000", 795) + price("1000", 500));
  const own = () => ownLines(page, page.locator("#one"), { text: "1000", night: false, font: [17, "600", "DM Mono"], words: [[27, 794, 30, 18], [29, 798, 42, 23]] });   // bounds as before; the price is digits only, so that no sign comes from the machine's font. Four digits are 40.8 px: the page's own box is 41 px for them
  expect(await drawnWith(page, "#one"), "every sign of the price is drawn by the repository's DM Mono").toEqual(MONO4);
  if (html) return expect(own()).rejects.toThrow(/toHaveText/);
  const { known } = await own(), got = await measure(page);
  expect(compare({ ...got, text: [], boxes: [], pics: [], ctl: [] } as Measured, got, { known })).toHaveLength(1);
});

// a child, so that the gate's measure sees both boxes (a sibling on top would hide the words, one below would be covered)
const twin = `<i style="position:absolute;inset:-1px;box-sizing:border-box;border:1px solid rgb(var(--edge));border-radius:6px"></i>`;
for (const [what, html, why] of [
  ["wrong text colour", tag({ css: "color:red" }), /text colour/], ["half opacity", tag({ css: "opacity:.5" }), /text colour|opacity/], ["a slightly faded parent", `<div style="opacity:.96">${tag()}</div>`, /opacity/],
  ["see-through ground", tag({ css: "background:rgba(var(--paper),.5)" }), /tag ground/], ["square corners", tag({ css: "border-radius:0" }), /tag corner/], ["a shadow", tag({ css: "box-shadow:0 2px 6px black" }), /tag shadow/],
  ["the same words on top of it", tag() + tag().replace("gs-kitchen-tag", "other"), /one element with these words/], ["the same box drawn twice", tag({ text: `GoServe Kitchen${twin}` }), /one painted box/],
] as const) test(`${what}: refused`, async ({ page }) => { await put(page, html); await expect(run(page)).rejects.toThrow(why); });
test("a change after the check is refused at the last comparison", async ({ page }) => {
  await put(page, tag()); const { still } = await tagLines(page, false, 209, 304); await still();
  await page.locator(".gs-kitchen-tag").evaluate((e) => { e.style.left = "209.8px"; });
  await expect(still()).rejects.toThrow(/as it was checked/);
});
for (const [what, css, why] of [["wrong colour", "color:red", /text colour/], ["half opacity", "opacity:.5", /text colour|opacity/]] as const) test(`price, ${what}: refused`, async ({ page }) => {
  await put(page, `<p id="one" style="position:absolute;left:28px;top:795px;margin:0;width:41px;height:22px;font:600 17px/22px 'DM Mono';color:rgb(var(--ink));white-space:nowrap;${css}">1000</p>`);
  expect(await drawnWith(page, "#one"), "every sign of the price is drawn by the repository's DM Mono").toEqual(MONO4);
  await expect(ownLines(page, page.locator("#one"), { text: "1000", night: false, font: [17, "600", "DM Mono"], words: [[27, 794, 30, 18], [29, 798, 42, 23]] })).rejects.toThrow(why);
});
test("the drawing's own missing-box line is named whole and once", () => {
  const want = ref("v3b-009-360")!;
  expect(compare(want, { ...want, boxes: [] }).filter((l) => l === V3B_MISSING)).toHaveLength(1);
});
