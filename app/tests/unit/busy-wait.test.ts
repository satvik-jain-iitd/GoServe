// CR-0193 (owner, 1 Jan 2027): a button that answers fast shows no sign of waiting. The moving line, the blue of Night and the resting of the others
// all start 450 ms after the tap; a second tap is refused at once, as before.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ui = readFileSync("src/ui/ui.css", "utf8"), look = readFileSync("src/ui/look.css", "utf8");
const rule = (css: string, start: string) => { const i = css.indexOf(start); if (i < 0) throw new Error(`no rule ${start}`); return css.slice(i, css.indexOf("}", i) + 1); };

describe("a fast answer shows no waiting (CR-0193)", () => {
  it("the line is not seen for the first 450 ms, then fills as before", () => {
    const bar = rule(ui, ".ui-busy-bar { position: absolute");
    expect(bar).toContain("opacity: 0");
    expect(bar).toContain("ui-busy-fill 3000ms cubic-bezier(.1,.7,.3,1) var(--gs-wait) forwards");
    expect(bar).toContain("ui-busy-show 1ms linear var(--gs-wait) forwards");
    expect(ui).toContain("@keyframes ui-busy-show { to { opacity: 1; } }");
  });
  it("one number holds the wait", () => { expect(ui).toMatch(/:root \{ --gs-wait: 450ms; \}/); });
  it("with less motion the line still waits, then stands", () => {
    expect(ui).toContain("@media (prefers-reduced-motion: reduce) { .ui-busy-bar { animation: ui-busy-show 1ms linear var(--gs-wait) forwards; width: 90%; } }");
  });
  it("Night's blue and the resting words wait as long as the line", () => {
    expect(rule(look, '[data-theme="night"] .is-busy:not(.danger, .danger-fill)')).toContain("transition: background-color 0s linear var(--gs-wait), color 0s linear var(--gs-wait)");
    expect(rule(look, ".ui-pair > button.rests")).toContain("transition: color 0s linear var(--gs-wait)");
  });
  it("what dims while a way in works waits too, and still takes no tap at once", () => {
    const dims = ui.split("\n").filter((l) => l.includes("[data-busy]") && l.includes("opacity: 0.5"));
    expect(dims.length).toBe(4);
    for (const l of dims) { expect(l).toContain("pointer-events: none"); expect(l).toContain("transition: opacity 120ms ease var(--gs-wait)"); }
  });
});
