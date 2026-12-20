// Story #653 (row T3): every text-on-background pair the app draws reaches WCAG AA in Day and in Night: 4.5:1, or 3:1 for large stamp text.
// The ratio is computed from app/src/styles/tokens.css. A pair under its limit fails with its name, the theme and the ratio.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(__dirname, "../../src/styles/tokens.css"), "utf8");
const appCss = readFileSync(resolve(__dirname, "../../src/styles/app.css"), "utf8");
const decls = (text: string) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
// The rules of tokens.css in file order; a rule applies to a theme when one of its selectors matches (:root and [data-theme] match both).
const rules = [...css.matchAll(/(^|\n)([^{}\n/][^{}]*)\{([^}]*)\}/g)].map((m) => ({ selectors: m[2].split(",").map((x) => x.trim()), body: m[3] }));
const themeVars = (theme: "day" | "night") => Object.assign({}, ...rules.filter((r) => r.selectors.some((x) => x === ":root" || x === "[data-theme]" || x === `[data-theme="${theme}"]`)).map((r) => decls(r.body)));

function colour(vars: Record<string, string>, token: string, depth = 0): string {
  const v = vars[token];
  if (v === undefined || depth > 8) throw new Error(`token ${token} is not defined`);
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) return colour(vars, ref[1], depth + 1);
  if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`token ${token} is not a plain colour: ${v}`);
  return v.toLowerCase();
}
const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// [name, background token, text token, minimum ratio]
const AA = 4.5, LARGE = 3;
const PAIRS: [string, string, string, number][] = [
  ["page text", "--md-background", "--md-on-background", AA],
  ["surface text", "--md-surface", "--md-on-surface", AA],
  ["muted text on the page", "--md-background", "--gs-text-muted", AA],
  ["muted text on a surface", "--md-surface", "--gs-text-muted", AA],
  ["notice (signed-in line, rider card, Sign out)", "--md-tertiary-container", "--md-on-tertiary-container", AA],
  ["badge", "--md-secondary-container", "--md-on-secondary-container", AA],
  ["badge ready", "--gs-status-ready", "--md-on-secondary-container", AA],
  ["badge fail", "--md-error-fill", "--md-on-error", AA],   // CR-0026: a fill that warns is walnut with white words in both looks
  ["filled button", "--md-primary", "--md-on-primary", AA],
  ["ghost button", "--md-background", "--md-primary", AA],
  ["chip off", "--md-background", "--md-on-background", AA],
  ["chip on", "--md-primary", "--md-on-primary", AA],
  ["error box", "--md-error-fill", "--md-on-error", AA],
  ["error line on the page", "--md-background", "--md-error", AA],   // CR-0026: walnut in Day, light walnut in Night
  ["error line on a surface", "--md-surface", "--md-error", AA],
  ["error line on a raised card", "--gs-raised", "--md-error", AA],
  ["offline line", "--md-surface-variant", "--md-on-surface", AA],
  ["Sent card title", "--md-surface", "--md-primary", AA],
  ["Sent card text", "--md-surface", "--md-on-surface", AA],
  ["tab bar", "--md-surface", "--gs-text-muted", AA],
  ["tab bar, current tab", "--md-surface", "--md-primary", AA],
  ["hero tag", "--gs-status-cooking", "--md-on-tertiary", AA],
  ["tag ready", "--gs-status-ready", "--md-on-tertiary", AA],
  ["tag delivered", "--gs-status-delivered", "--gs-on-action", AA],
  ["tag placed", "--md-background", "--gs-text-muted", AA],
  ["pill half, chosen", "--gs-raised", "--md-on-surface", AA],
  ["stamp placed", "--md-background", "--gs-status-placed", LARGE],
    ["stamp accepted", "--md-background", "--gs-status-accepted", LARGE],
  ["stamp cooking", "--gs-status-cooking", "--md-on-tertiary", LARGE],
  ["stamp ready", "--gs-status-ready", "--md-on-tertiary", LARGE],
  ["stamp delivered", "--md-background", "--gs-status-delivered", LARGE],
  ["stamp error", "--md-background", "--md-error", LARGE],
];

describe("text on background reaches WCAG AA in Day and Night", () => {
  for (const theme of ["day", "night"] as const) {
    const vars = themeVars(theme);
    for (const [name, bg, fg, min] of PAIRS) {
      it(`${theme}: ${name}`, () => {
        const r = ratio(colour(vars, bg), colour(vars, fg));
        expect(r, `${name} (${theme}) is ${r.toFixed(2)}:1, needs ${min}:1`).toBeGreaterThanOrEqual(min);
      });
    }
  }
});

describe("the CSS uses the pairs the test checks", () => {
  it(".notice and .badge take their text from the on-container tokens", () => {
    expect(appCss).toMatch(/\.notice \{[^}]*color: var\(--md-on-tertiary-container\)/);
    expect(appCss).toMatch(/\.badge \{[^}]*color: var\(--md-on-secondary-container\)/);
  });
});

// Story #2009: the bell and the pin sit on a lime-soft disc. The mark (an icon, so 3:1) must read in Day and in Night.
// The mark's colour is read from ui.css: the base rule, then a [data-theme="night"] rule for that class if there is one.
describe("the bell and pin marks read on their lime-soft disc", () => {
  const uiCss = readFileSync(resolve(__dirname, "../../src/ui/ui.css"), "utf8");
  const uiRules = [...uiCss.matchAll(/(^|\n)([^{}\n/@][^{}]*)\{([^}]*)\}/g)].map((m) => ({ selectors: m[2].split(",").map((x) => x.trim()), body: m[3] }));
  const markToken = (cls: string, theme: "day" | "night") => {
    const pick = (sel: string) => uiRules.filter((r) => r.selectors.includes(sel)).map((r) => r.body.match(/(?:^|;|\s)color:\s*var\((--[\w-]+)\)/)?.[1]).filter(Boolean).pop();
    const base = pick(cls);
    return (theme === "night" && pick(`[data-theme="night"] ${cls}`)) || base;
  };
  for (const cls of [".ui-bellbadge", ".ui-pinbadge"]) {
    it(`day: ${cls} keeps its mark as before (--md-primary)`, () => expect(markToken(cls, "day")).toBe("--md-primary"));
    for (const theme of ["day", "night"] as const) {
      it(`${theme}: ${cls} mark on --gs-lime-soft is 3:1 or more`, () => {
        const vars = themeVars(theme);
        const r = ratio(colour(vars, "--gs-lime-soft"), colour(vars, markToken(cls, theme)!));
        expect(r, `${cls} (${theme}) is ${r.toFixed(2)}:1, needs 3:1`).toBeGreaterThanOrEqual(LARGE);
      });
    }
  }
});

// Story #2010: the "out for delivery" tag in the kitchen and admin lists. Its text on its own fill must be 4.5:1 in Day and Night.
// Fill and text are read from ui.css: the base rule, then a [data-theme="night"] rule for the class if there is one.
describe("the out for delivery tag reads on its fill", () => {
  const uiCss = readFileSync(resolve(__dirname, "../../src/ui/ui.css"), "utf8");
  const uiRules = [...uiCss.matchAll(/(^|\n)([^{}\n/@][^{}]*)\{([^}]*)\}/g)].map((m) => ({ selectors: m[2].split(",").map((x) => x.trim()), body: m[3] }));
  const token = (sel: string, prop: "color" | "background", theme: "day" | "night") => {
    const pick = (s: string) => uiRules.filter((r) => r.selectors.includes(s)).map((r) => r.body.match(new RegExp(`(?:^|;|\\s)${prop}:\\s*var\\((--[\\w-]+)\\)`))?.[1]).filter(Boolean).pop();
    return (theme === "night" && pick(`[data-theme="night"] ${sel}`)) || pick(sel);
  };
  it("day: .ui-tag.out keeps its text as before (--gs-paper)", () => expect(token(".ui-tag.out", "color", "day")).toBe("--gs-paper"));
  for (const theme of ["day", "night"] as const) {
    it(`${theme}: .ui-tag.out text on its fill is 4.5:1 or more`, () => {
      const vars = themeVars(theme);
      const r = ratio(colour(vars, token(".ui-tag.out", "background", theme)!), colour(vars, token(".ui-tag.out", "color", theme)!));
      expect(r, `.ui-tag.out (${theme}) is ${r.toFixed(2)}:1, needs 4.5:1`).toBeGreaterThanOrEqual(AA);
    });
  }
});

// Story #2011: .ui-chip-warn was used by no screen and was 1.12:1 at Night. An unused rule is removed, not kept unreadable.
describe("no unused warning chip", () => {
  it("ui.css has no .ui-chip-warn rule", () => {
    expect(readFileSync(resolve(__dirname, "../../src/ui/ui.css"), "utf8")).not.toMatch(/\.ui-chip-warn\b/);
  });
});
