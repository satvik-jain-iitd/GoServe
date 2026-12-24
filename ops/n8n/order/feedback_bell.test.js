// Story #2005 (epic #2002) tests, written before the code (red first). Run: node --test "ops/n8n/order/*.test.js"
// GS MAIN 35 Feedback bell: every 10 minutes, take the customer notes not yet told, send each through GS SUB 18 (Telegram), and mark
// as told only the notes Telegram took. dry_run and the kill switch send nothing and mark nothing. Clock and dry_run: story #2046.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { build } = require('./build');
const { checkLayout } = require('../lib/layout_checks');

const IDS = { main01: 'MAIN1', sub17: 'SUB17', sub18: 'SUB18', main35: 'MAIN35', alert: 'ALERT1' };
const wf = build({ ids: IDS, chatId: '42', supabaseUrl: 'https://dev.example' });
const src = (f) => fs.readFileSync(path.join(__dirname, 'code', f), 'utf8');
const runCode = (file, items, nodes = {}) => new Function('$input', '$', src(file))(
  { first: () => ({ json: items[0] }), all: () => items.map((json) => ({ json })) },
  (n) => ({ first: () => ({ json: (nodes[n] || [])[0] }), all: () => (nodes[n] || []).map((json) => ({ json })), isExecuted: n in nodes })).map((x) => x.json);
const byName = (w, n) => w.nodes.find((x) => x.name === n);
const next = (w, from, out = 0) => (w.connections[from]?.main[out] || []).map((x) => x.node);
const cfg = (w) => Object.fromEntries(byName(w, 'Config').parameters.assignments.assignments.map((a) => [a.name, a.value]));

test('B1 MAIN 35 wiring: a ten minute clock, Config, kill switch, take the notes, dry run gate, SUB 18 once for each, mark told', () => {
  const m = wf.main35;
  assert.equal(m.name, 'GS MAIN 35 Feedback bell');
  assert.equal(byName(m, 'Every 10 minutes').parameters.rule.interval[0].expression, '0 */10 * * * *');
  assert.deepEqual(next(m, 'Every 10 minutes'), ['Config']);
  assert.deepEqual(next(m, 'Config'), ['Kill switch?']);
  assert.deepEqual([next(m, 'Kill switch?', 0), next(m, 'Kill switch?', 1)], [['Paused'], ['Tick']]);
  assert.deepEqual(next(m, 'Tick'), ['Take notes']);
  assert.deepEqual(next(m, 'Take notes'), ['Expand notes']);
  assert.deepEqual(next(m, 'Expand notes'), ['Dry run?']);
  assert.deepEqual([next(m, 'Dry run?', 0), next(m, 'Dry run?', 1)], [['Would send'], ['Call SUB 18 Tell']]);
  assert.deepEqual(next(m, 'Call SUB 18 Tell'), ['Told ids']);
  assert.deepEqual(next(m, 'Told ids'), ['Mark told']);
  const call = byName(m, 'Call SUB 18 Tell').parameters;
  assert.deepEqual([call.workflowId.value, call.mode, call.options.waitForSubWorkflow], ['SUB18', 'each', true]);
  assert.equal(byName(m, 'Take notes').parameters.url, '={{ $json.supabase_url }}/rest/v1/rpc/feedback_bell_take');
  assert.equal(byName(m, 'Mark told').parameters.url, '={{ $json.supabase_url }}/rest/v1/rpc/feedback_bell_told');
  assert.equal(m.settings.saveDataSuccessExecution, 'none');   // 144 runs a day would bury real errors
  assert.equal(m.settings.errorWorkflow, 'ALERT1');
});

test('B2 Config: dry_run and the kill switch are off in dev and prod, so a deploy never silences the bell; chat, cap and address come from the build', () => {
  assert.deepEqual(cfg(wf.main35), { kill_switch: false, dry_run: false, supabase_url: 'https://dev.example', env: 'dev', chat_id: '42', cap: 20 });
  const prod = cfg(build({ ids: IDS, chatId: '42', env: 'prod' }).main35);
  assert.deepEqual([prod.env, prod.dry_run], ['prod', false]);
});

test('B3 Tick: the Config travels on and asks for at most cap notes', () => {
  const [t] = runCode('feedback_bell_tick.js', [{ kill_switch: false, dry_run: true, supabase_url: 'u', env: 'dev', chat_id: '42', cap: 20 }]);
  assert.deepEqual(t, { kill_switch: false, dry_run: true, supabase_url: 'u', env: 'dev', chat_id: '42', rpc_body: { p_limit: 20 } });
});

test('B4 Expand notes: one item per note, in the shape SUB 18 takes, no picture; a database error or no note gives no item', () => {
  const tick = [{ kill_switch: false, dry_run: false, supabase_url: 'u', env: 'dev', chat_id: '42' }];
  const rows = [{ id: 'f1', role: 'customer', text: 'Show the rider', doing: 'other', screen: 'you', order_id: null, build: 'b-1' }, { id: 'f2', role: 'customer', text: 'x', doing: 'other', screen: 'you', order_id: null, build: null }];
  const out = runCode('feedback_bell_expand.js', [{ statusCode: 200, body: { rows } }], { Tick: tick });
  assert.deepEqual(out.map((x) => x.id), ['f1', 'f2']);
  assert.deepEqual(out[0], { id: 'f1', row: rows[0], image_b64: '', has_image: false, drive_ready: false, drive_folder_id: '', chat_id: '42', env: 'dev', supabase_url: 'u', dry_run: false });
  assert.deepEqual(runCode('feedback_bell_expand.js', [{ statusCode: 200, body: { rows: [] } }], { Tick: tick }), []);
  assert.deepEqual(runCode('feedback_bell_expand.js', [{ statusCode: 500, body: {} }], { Tick: tick }), []);
});

test('B5 Told ids: only the notes Telegram took (a message id) are marked; none taken means no call (AC-2, AC-3)', () => {
  const tick = [{ supabase_url: 'u' }];
  const sent = [{ id: 'f1', told: true }, { id: 'f2', told: false }, { id: 'f3', told: true }];
  assert.deepEqual(runCode('feedback_bell_told.js', sent, { Tick: tick, 'Call SUB 18 Tell': sent }), [{ supabase_url: 'u', rpc_body: { p_ids: ['f1', 'f3'] } }]);
  assert.deepEqual(runCode('feedback_bell_told.js', [{ id: 'f2', told: false }], { Tick: tick, 'Call SUB 18 Tell': [{ id: 'f2', told: false }] }), []);
});

test('B6 SUB 18 hands back the note id and whether Telegram took it; MAIN 35 may call it', () => {
  const s = wf.sub18;
  assert.deepEqual(next(s, 'Notify owner'), ['Result']);
  assert.equal(s.settings.callerIds, 'SUB17,MAIN35');
  const ok = runCode('feedback_result.js', [{ message_id: 77, chat: { id: 42 } }], { Start: [{ id: 'f1' }] });
  const bad = runCode('feedback_result.js', [{ error: 'Bad Request: chat not found' }], { Start: [{ id: 'f1' }] });
  assert.deepEqual([ok, bad], [[{ id: 'f1', told: true }], [{ id: 'f1', told: false }]]);
});

test('B7 the message: role, the words escaped and whole up to 500 letters, the app build; no phone, address or name (AC-4)', () => {
  const words = 'खाना ठंडा था <b>&</b> ' + 'x'.repeat(470);
  const start = { id: 'f1', chat_id: '42', env: 'dev', has_image: false, drive_ready: false, row: { role: 'customer', text: words, doing: 'other', screen: 'you', order_id: null, build: 'b-7', context: { phone: 'Pixel 7' } } };
  const [m] = runCode('feedback_message.js', [start], { Start: [start] });
  assert.ok(m.text.includes('from customer'));
  assert.ok(m.text.includes('खाना ठंडा था &lt;b&gt;&amp;&lt;/b&gt;'));
  assert.ok(m.text.includes('x'.repeat(470)));   // the whole note, not cut at 300
  assert.ok(m.text.includes('Build: b-7'));
  assert.ok(!m.text.includes('Pixel 7'));
  assert.equal(m.chat_id, '42');
});

test('B8 canvas layout and deploy order: MAIN 35 after SUB 18', () => {
  assert.deepEqual(checkLayout(wf.main35, wf.main35.sections), []);
  assert.deepEqual(checkLayout(wf.sub18, wf.sub18.sections), []);
  const { ORDER, NAMES } = require('./deploy');
  assert.ok(ORDER.indexOf('main35') > ORDER.indexOf('sub18'));
  assert.equal(NAMES.main35, wf.main35.name);
});
