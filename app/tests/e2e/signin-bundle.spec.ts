// Story #1957 (S4 of epic #1953) and edge 56: the fixed test code is never shown AS the code. Owner, 6 Dec 2026: "1, 2, 3, 4, 5, 6 should not be visible anywhere as
// the test code", then a minute later "in the default you can keep it 1 2 3 4 5 6" (the pin placeholder of 8 Nov stays). So every built text file is read and 123456
// may appear only in the allow list below, by exact match. The web server builds dist/ before the run.
import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);

const ALLOWED = [
  "0123456789",        // the digit alphabet of supabase-js's random string
  "e.g. 123456",       // the pin code placeholder (PinMapScreen), owner, 8 Nov 2026
  "123456, 123457",    // the pin codes placeholder (AdminCity), owner, 8 Nov 2026
];

test("B1 no built file of the app holds 123456 outside the pin placeholders", () => {
  const text = files("dist").filter((f) => /\.(js|css|html|json|webmanifest|txt)$/.test(f));
  expect(text.some((f) => f.endsWith(".js"))).toBe(true);
  const hits = text.filter((f) => ALLOWED.reduce((b, a) => b.replaceAll(a, ""), readFileSync(f, "utf8")).includes("123456"));
  expect(hits).toEqual([]);
});
