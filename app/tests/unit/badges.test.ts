// nt-icons: the small sign beside an alert is the inner sign of that app's own icon. A phone paints every solid point in one colour, so the picture is white on nothing, and each app has its own.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { pushWorkerSource } from "../../src/pwa-push";

const at = (app: string) => resolve(import.meta.dirname, `../../public/icons/badge-${app}-96.png`);
function alpha(file: string): number[] {   // the solid part of each point: 8 bit, four parts, no interlace, which is how Chrome writes a picture
  const b = readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), parts: Buffer[] = [];
  expect([w, h, b[24], b[25], b[28]]).toEqual([96, 96, 8, 6, 0]);
  for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i); if (b.toString("latin1", i + 4, i + 8) === "IDAT") parts.push(b.subarray(i + 8, i + 8 + n)); i += n + 12; }
  const raw = inflateSync(Buffer.concat(parts)), row = w * 4, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < row; x++) {
    const f = raw[y * (row + 1)], v = raw[y * (row + 1) + 1 + x], l = x >= 4 ? px[y * row + x - 4] : 0, u = y ? px[(y - 1) * row + x] : 0, c = x >= 4 && y ? px[(y - 1) * row + x - 4] : 0, p = l + u - c;
    const pick = Math.abs(p - l) <= Math.abs(p - u) && Math.abs(p - l) <= Math.abs(p - c) ? l : Math.abs(p - u) <= Math.abs(p - c) ? u : c;
    px[y * row + x] = (v + [0, l, u, (l + u) >> 1, pick][f]) & 255;
  }
  return Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]);
}
describe("the small sign of each app", () => {
  const seen = new Set<string>();
  for (const app of ["customer", "kitchen", "rider", "admin"]) it(`${app}: a sign on nothing, clear of the edge`, () => {
    expect(existsSync(at(app))).toBe(true);
    const a = alpha(at(app)), solid = a.filter((v) => v > 128).length / a.length;
    expect(solid).toBeGreaterThan(0.1); expect(solid).toBeLessThan(0.6);
    for (let i = 0; i < 96; i++) expect([a[i], a[95 * 96 + i], a[i * 96], a[i * 96 + 95]]).toEqual([0, 0, 0, 0]);
    seen.add(a.map((v) => (v > 128 ? 1 : 0)).join(""));
  });
  it("no two are the same, and the worker takes the one of its own app", () => { expect(seen.size).toBe(4); expect(pushWorkerSource("https://x.test", "k")).toContain("badge: '/icons/badge-' + GS_APP + '-96.png'"); });
});
