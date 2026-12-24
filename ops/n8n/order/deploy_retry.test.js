// Story (deploy retry, reviewer's ask 29 Oct 2026): the prod deploy stopped after SUB 14 with "Unexpected token '<', "<!DOCTYPE "... is not valid JSON": the shared box answered a Cloudflare 520 HTML page.
// A non-JSON answer is retried (3 tries, 30 s apart); a JSON answer, good or a refusal, is never retried; --from resumes at one workflow.
// Run: node --test "ops/n8n/order/*.test.js"
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeCall, readAll, resumeFrom, onlyOf, shellTargets, requireToken } = require('./deploy');

const html = () => ({ ok: false, status: 520, json: async () => { throw new SyntaxError('Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON'); } });
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const refuse = () => ({ ok: false, status: 401, json: async () => ({ message: 'unauthorized' }) });
const fake = (answers) => { const calls = []; const fn = async (url) => { calls.push(url); const a = answers.shift(); if (a instanceof Error) throw a; return a; }; fn.calls = calls; return fn; };

test('R1 an HTML answer is tried again after a wait, and the good answer is returned', async () => {
  const f = fake([html(), html(), ok({ data: [1] })]); const waits = [];
  const call = makeCall(f, 'key', { sleep: async (ms) => waits.push(ms) });
  assert.deepEqual(await call('GET', '/workflows'), { data: [1] });
  assert.equal(f.calls.length, 3);
  assert.deepEqual(waits, [30000, 30000]);
});

test('R2 three HTML answers in a row stop with a plain error that names the call', async () => {
  const f = fake([html(), html(), html()]);
  const call = makeCall(f, 'key', { sleep: async () => {} });
  await assert.rejects(call('PUT', '/workflows/abc', {}), /PUT \/workflows\/abc.*not JSON.*3 tries/);
  assert.equal(f.calls.length, 3);
});

test('R3 a JSON refusal is a real answer: no retry, the error as before', async () => {
  const f = fake([refuse()]);
  const call = makeCall(f, 'key', { sleep: async () => { throw new Error('must not wait'); } });
  await assert.rejects(call('GET', '/workflows'), /GET \/workflows -> 401.*unauthorized/);
  assert.equal(f.calls.length, 1);
});

test('R4 a dropped connection is tried again like an HTML answer', async () => {
  const f = fake([new TypeError('fetch failed'), ok({ ok: true })]);
  const call = makeCall(f, 'key', { sleep: async () => {} });
  assert.deepEqual(await call('GET', '/workflows'), { ok: true });
});

test('R5 --from skips the workflows before it and refuses a name that is not in the list', () => {
  assert.deepEqual(resumeFrom(['alert', 'sub11', 'sub12', 'sub13'], 'sub12'), ['sub12', 'sub13']);
  assert.deepEqual(resumeFrom(['alert', 'sub11'], undefined), ['alert', 'sub11']);
  assert.throws(() => resumeFrom(['alert', 'sub11'], 'sub99'), /--from sub99/);
});

test('R6 --only deploys that one workflow and refuses a name that is not in the list', () => {
  assert.deepEqual(onlyOf(['alert', 'sub11', 'sub12'], 'alert'), ['alert']);
  assert.throws(() => onlyOf(['alert', 'sub11'], 'nope'), /not one of/);
});

test('R7 with --only, a missing id outside the list gets no shell (no POST), one inside it does', () => {
  const ORD = ['alert', 'sub11', 'sub12'];
  assert.deepEqual(shellTargets(ORD, ['alert'], { alert: 'a1', sub11: null, sub12: null }, true), []);
  assert.deepEqual(shellTargets(ORD, ['alert'], { alert: null, sub11: null, sub12: null }, true), ['alert']);
  assert.deepEqual(shellTargets(ORD, ORD, { alert: 'a1', sub11: null, sub12: 's2' }, false), ['sub11']);   // a full deploy is as before
});
test('R8 with --only, a missing demo token is refused in plain words, never made', () => {
  assert.throws(() => requireToken(undefined, true), /demo token/);
  assert.equal(requireToken('abc', true), 'abc');
  assert.equal(requireToken(undefined, false), null);   // a full deploy makes its own, as before
});

test('R9 the workflow list is read to its last page, so a workflow on page two is never made a second time (story #2046)', async () => {
  const f = fake([ok({ data: [{ name: 'A' }], nextCursor: 'c+1' }), ok({ data: [{ name: 'B' }], nextCursor: null })]);
  assert.deepEqual((await readAll(makeCall(f, 'key'), '/workflows')).map((w) => w.name), ['A', 'B']);
  assert.deepEqual(f.calls.map((u) => u.split('/api/v1')[1]), ['/workflows?limit=250', '/workflows?limit=250&cursor=c%2B1']);
});
