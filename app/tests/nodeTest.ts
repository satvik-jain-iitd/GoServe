// The copied logic (src/brain) brings its own tests, written for Node's runner. They run here unchanged: this file answers for "node:test".
import { afterEach, test as run, vi } from "vitest";

type Body = (t: { diagnostic: (s: string) => void; test: (name: string, f: () => unknown) => Promise<void> }) => unknown;
const NATIVE_ONLY = /^(the root test script runs brain tests|the package is @goserve\/brain)/;   // two checks about the native repo's own package files
export const test = (name: string, body: Body): void => {
  if (NATIVE_ONLY.test(name)) { run.skip(name, () => undefined); return; }
  run(name, async () => { await body({ diagnostic: () => undefined, test: async (_n, f) => { await f(); } }); });
};
export const mock = { timers: {
  enable: (o: { apis: string[]; now?: number }) => { vi.useFakeTimers({ toFake: (o.apis.includes("setTimeout") ? ["setTimeout", "clearTimeout", ...(o.apis.includes("Date") ? ["Date"] : [])] : ["Date"]) as never, ...(o.now === undefined ? {} : { now: o.now }) }); },
  tick: (ms: number) => { vi.advanceTimersByTime(ms); },
  reset: () => { vi.useRealTimers(); },
} };
afterEach(() => { vi.useRealTimers(); });
export default test;
