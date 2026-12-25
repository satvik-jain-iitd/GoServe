import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceCommandOf } from "./voiceCommand";
import { voiceScore } from "./voiceScore";
import { VOICE_PARAMS } from "./voice.params";
import { VOICE_GOLDEN, VOICE_GOLDEN_MENU } from "./golden/voiceCommand.golden";

const run = () => voiceScore(VOICE_GOLDEN.map((g) => ({ want: g.want, got: voiceCommandOf(g.text, VOICE_GOLDEN_MENU, VOICE_PARAMS) })), VOICE_PARAMS);

test("the parser passes golden v0", () => {
  const r = run();
  assert.equal(r.pass, true, r.why.join("; "));
  assert.equal(r.wrongCounts, 0);
  assert.ok((r.share ?? 0) >= 0.9);
});

test("the score is printed with its versions", (t) => {
  const r = run();
  t.diagnostic(JSON.stringify({ golden: "v0", params: VOICE_PARAMS.version, share: r.share, wrongCounts: r.wrongCounts }));
  assert.equal(r.n, 60);
});
