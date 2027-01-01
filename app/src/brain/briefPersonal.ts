// F5-S10: no person in the brief. A phone number or a map point in any line is named as '<kind>:<part>:<line index>'.
// A name cannot be caught by a pattern; the test proves no row field reaches a line, since lines are built from counts only.
import type { Brief } from "./brief";

const BRIEF_PERSONAL_PATTERNS: Readonly<Record<"phone" | "point", RegExp>> = Object.freeze({
  phone: /(^|\D)(\+?91[\s-]?|0)?\d(?:[\s-]?\d){9}(\D|$)/, // ten digits, one space or dash allowed between any two, with or without +91, 91 or 0 in front
  point: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
});

export function briefPersonalCheck(b: Brief): string[] {
  const out: string[] = [];
  for (const part of b.parts) {
    part.lines.forEach((l, i) => {
      for (const [kind, re] of Object.entries(BRIEF_PERSONAL_PATTERNS)) if (re.test(l.text)) out.push(`${kind}:${part.name}:${i}`);
    });
  }
  return out;
}
