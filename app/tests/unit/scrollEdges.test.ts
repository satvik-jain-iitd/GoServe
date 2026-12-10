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

// Card CR-0024 (design review G-02, owner 10 Dec 2026): the shared scroll cue.
import { cueState, orderArrived, tapScroll, CUE_MIN, CUE_H } from "../../src/lib/scrollEdges";

describe("cueState (CR-0024)", () => {
  it("a box that hides 48 px or more opens with the shadow and See below", () => {
    expect(cueState(285, 285, false)).toEqual({ shadow: true, strip: true });
    expect(cueState(CUE_MIN, CUE_MIN, false)).toEqual({ shadow: true, strip: true });
  });
  it("a box that hides under 48 px gets no cue at all (label 7): the screen is made to fit instead", () => {
    expect(cueState(47, 47, false)).toEqual({ shadow: false, strip: false });
    expect(cueState(31, 31, false)).toEqual({ shadow: false, strip: false });
  });
  it("after the first scroll the strip goes and the shadow stays while anything is below", () => {
    expect(cueState(400, 200, true)).toEqual({ shadow: true, strip: false });
    expect(cueState(400, 20, true)).toEqual({ shadow: true, strip: false });
  });
  it("at the end nothing shows, and the shadow comes back on the way up", () => {
    expect(cueState(400, 0, true)).toEqual({ shadow: false, strip: false });
    expect(cueState(400, 150, true)).toEqual({ shadow: true, strip: false });
  });
});

describe("orderArrived (CR-0024, the kitchen's New and Cooking)", () => {
  it("brings See below back when a new order starts below the edge", () => {
    expect(orderArrived(6, 7, 900, 850)).toBe(true);
  });
  it("not when the new order is in view, or when no order came", () => {
    expect(orderArrived(6, 7, 600, 850)).toBe(false);
    expect(orderArrived(7, 7, 900, 850)).toBe(false);
    expect(orderArrived(7, 6, 900, 850)).toBe(false);
  });
});

describe("tapScroll (CR-0024, a tap on See below)", () => {
  // a box from 69 to 547 on the screen (edge 547), scrolled to 0, able to scroll 285
  it("brings the named target (the tracker's delivery code) fully into view, 16 px above the edge", () => {
    expect(tapScroll(0, 285, 69, 547, { top: 690, bottom: 760 }, [])).toBe(229);
  });
  it("brings the first order that starts under the strip into view", () => {
    const items = [{ top: 100, bottom: 200 }, { top: 210, bottom: 480 }, { top: 490, bottom: 600 }, { top: 610, bottom: 700 }];
    expect(tapScroll(0, 900, 69, 547, null, items)).toBe(69);   // the third order (its bottom 600 is under the strip): 600 - 547 + 16
    expect(items[2].bottom > 547 - CUE_H + 1).toBe(true);
  });
  it("otherwise scrolls one screen down, and never past the end", () => {
    expect(tapScroll(0, 1422, 69, 547, null, [])).toBe(406);
    expect(tapScroll(1300, 1422, 69, 547, null, [])).toBe(1422);
  });
  it("a target taller than the view is brought to the top", () => {
    expect(tapScroll(0, 2000, 69, 547, { top: 600, bottom: 1300 }, [])).toBe(523);
  });
});
