// 11-S01: the menu check numbers, version 1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MENU_PARAMS, menuParamsCheck } from "./menu.params";
import { PARAMS_VERSION } from "./params";

test("the shipped numbers are menu_check@1", () => {
  assert.match(MENU_PARAMS.version, PARAMS_VERSION);
  assert.deepEqual({ ...MENU_PARAMS }, {
    version: "menu_check@1",
    windowDays: 28, minPlates: 20, popularShare: 0.7, priorWeight: 10, minSideDays: 7, noticeChange: 0.15,
    maxPriceStepShare: 0.1, priceRoundPaise: 500, goodScore: 4.0, commentModelMargin: 0.1, commentMinWordLetters: 3,
    commentStopWords: ["veg", "and", "the", "with", "special", "combo"],
  });
  assert.equal(Object.isFrozen(MENU_PARAMS), true);
  assert.equal(Object.isFrozen(MENU_PARAMS.commentStopWords), true);
  assert.deepEqual(menuParamsCheck(MENU_PARAMS), { ok: true });
});

test("a share above 1 is refused", () => {
  const why = "popularShare must be above 0 and at most 1";
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, popularShare: 1.4 }), { ok: false, why });
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, popularShare: 0 }), { ok: false, why });
});

test("no version is refused", () => {
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, version: "" }), { ok: false, why: "missing: version" });
  const { version: _v, ...rest } = MENU_PARAMS;
  assert.deepEqual(menuParamsCheck(rest), { ok: false, why: "missing: version" });
});

test("a version in the wrong form is refused", () => {
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, version: "menu-v1" }), { ok: false, why: "bad version" });
});

test("every count and step is above 0", () => {
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, minPlates: 0 }), { ok: false, why: "minPlates must be above 0" });
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, maxPriceStepShare: 0 }), { ok: false, why: "maxPriceStepShare must be above 0 and at most 1" });
  assert.deepEqual(menuParamsCheck({ ...MENU_PARAMS, windowDays: undefined }), { ok: false, why: "windowDays must be above 0" });
});
