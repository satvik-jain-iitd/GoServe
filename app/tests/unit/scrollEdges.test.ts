// Story 1899: the frosted lip shows only while content scrolls under it.
import { describe, expect, it } from "vitest";
import { edgeState } from "../../src/lib/scrollEdges";

describe("edgeState", () => {
  it("at rest at the top: nothing is under the header, the rest of the list is under the foot", () => {
    expect(edgeState(0, 600, 1400)).toEqual({ scrolled: false, more: true });
  });
  it("in the middle: both lips show", () => {
    expect(edgeState(300, 600, 1400)).toEqual({ scrolled: true, more: true });
  });
  it("at the end: the foot lip goes", () => {
    expect(edgeState(800, 600, 1400)).toEqual({ scrolled: true, more: false });
  });
  it("a short list that fits has no lip at all", () => {
    expect(edgeState(0, 600, 500)).toEqual({ scrolled: false, more: false });
    expect(edgeState(0, 600, 600)).toEqual({ scrolled: false, more: false });
  });
});
