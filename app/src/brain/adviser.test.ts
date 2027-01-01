// F4-S01: the adviser seat and a fake adviser for tests.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser } from "./adviser";

// Brain may not use a timer, so the test hands the fake its wait (F4 runner gets `clock` the same way).
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

test("a fake adviser gives back its answer", async () => {
  const a = fakeAdviser({ name: "fake-nearest", version: "1", answer: { riderId: "r2" } });
  assert.equal(a.name, "fake-nearest");
  assert.equal(a.version, "1");
  assert.deepEqual(await a.advise({}), { riderId: "r2" });
});

test("a fake adviser can answer null", async () => {
  assert.equal(await fakeAdviser({ name: "f", version: "1", answer: null }).advise({}), null);
});

test("a fake adviser set to fail rejects with fake_failure", async () => {
  await assert.rejects(fakeAdviser({ name: "f", version: "1", answer: 1, fail: true }).advise({}), /fake_failure/);
});

test("a fake adviser set to wait answers only after the wait", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let got: unknown = "pending";
    fakeAdviser({ name: "f", version: "1", answer: { riderId: "r2" }, waitMs: 2000, sleep }).advise({}).then((v) => { got = v; });
    mock.timers.tick(1999);
    await Promise.resolve(); await Promise.resolve();
    assert.equal(got, "pending");
    mock.timers.tick(1);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.deepEqual(got, { riderId: "r2" });
  } finally {
    mock.timers.reset();
  }
});
