// Story #1015 (board E2a): the delivery time line is built only from what the server gave.
import { describe, it, expect } from "vitest";
import { etaView, holdView } from "../../src/lib/eta";

const AT = "2026-11-08T14:00:00Z";
const t = (min: number) => new Date(AT).getTime() + min * 60_000;

describe("etaView", () => {
  it("S1 no answer yet, or no number from the server: working it out, never a fixed 20", () => {
    expect(etaView(null, t(0))).toEqual({ kind: "working" });
    expect(etaView({ lo: null, late: false, at: AT }, t(0))).toEqual({ kind: "working" });
  });
  it("S2 the server's lo minutes and the clock they land on; the number counts down between answers and stops at 1", () => {
    expect(etaView({ lo: 25, late: false, at: AT }, t(0))).toMatchObject({ kind: "time", min: 25 });
    expect(etaView({ lo: 25, late: false, at: AT }, t(10))).toMatchObject({ min: 15 });
    expect(etaView({ lo: 25, late: false, at: AT }, t(10.5))).toMatchObject({ min: 15 });   // part of a minute rounds up
    expect(etaView({ lo: 25, late: false, at: AT }, t(40))).toMatchObject({ min: 1 });
  });
  it("S3 item 32/38: late keeps the number and the countdown; the line says who it waits on, never a sorry", () => {
    expect(etaView({ lo: 25, late: true, at: AT }, t(10), "preparing")).toEqual({ kind: "time", min: 15, line: "Waiting on the kitchen" });
    expect(etaView({ lo: 25, late: true, at: AT }, t(0), "placed")).toMatchObject({ kind: "time", min: 25, line: "Waiting on the kitchen" });
    expect(etaView({ lo: 25, late: true, at: AT }, t(0), "ready")).toMatchObject({ line: "Waiting on the rider" });
    expect(etaView({ lo: 25, late: true, at: AT }, t(40), "out_for_delivery")).toEqual({ kind: "time", min: 1, line: "Waiting on the rider" });
  });
  it("S4 item 38: on time has the one line On time", () => {
    expect(etaView({ lo: 25, late: false, at: AT }, t(0), "preparing")).toEqual({ kind: "time", min: 25, line: "On time" });
  });
  it("item 33: the number never falls below the floor and never rises above the last answer; the waiting line shows only while the floor holds the number", () => {
    const e = (lo: number, floor: number | null, late = false) => ({ lo, late, at: AT, floor });
    expect(etaView(e(25, 9), t(0), "ready")).toEqual({ kind: "time", min: 25, line: "On time" });
    expect(etaView(e(25, 9), t(20), "ready")).toEqual({ kind: "time", min: 9, line: "Waiting on the rider" });   // the countdown said 5; the floor holds 9
    expect(etaView(e(25, 9), t(20), "preparing")).toMatchObject({ min: 9, line: "Waiting on the kitchen" });
    expect(etaView(e(8, 12), t(0), "ready")).toMatchObject({ min: 8 });   // never more than the last answer
    expect(etaView(e(25, 1), t(40), "out_for_delivery")).toEqual({ kind: "time", min: 1, line: "Waiting on the rider" });
  });
  it("item 33b: the number the customer saw never goes up; the line says who the order waits on while the true time is above it", () => {
    const up = { kind: "time" as const, min: 13, line: "On time" };   // Ready: ride 9 + rider 4; the screen showed 9
    expect(holdView(up, 9, "ready")).toEqual({ kind: "time", min: 9, line: "Waiting on the rider" });
    expect(holdView(up, 9, "preparing")).toEqual({ kind: "time", min: 9, line: "Waiting on the kitchen" });
    expect(holdView({ kind: "time", min: 8, line: "On time" }, 9, "ready")).toEqual({ kind: "time", min: 8, line: "On time" });   // it fell: show it
    expect(holdView(up, undefined, "ready")).toEqual(up);   // nothing shown yet
    expect(holdView({ kind: "working" }, 9, "ready")).toEqual({ kind: "working" });
  });
});
