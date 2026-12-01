// ERR 00, node "Dedupe" (story 1888): one alert per outage. State lives in the workflow's static data, keyed by workflow and node.
// A failure that opens a new outage goes on to Format. Later failures of the same workflow and node stay quiet while they keep coming less than QUIET apart.
// The 5 minute check (no execution on the item) sends one "Back to normal after N failures" line for each outage that has been quiet for QUIET, once.
// The error workflow only runs on a failure, so "ran clean" is read as "no failure for QUIET" (the timers run every 30 seconds or faster).
const QUIET = 10 * 60 * 1000;
const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const store = $getWorkflowStaticData('global');
const open = store.outages = store.outages || {};
const now = Date.now();
const out = [];
for (const it of $input.all()) {
  const e = it.json;
  if (e.execution) {
    const key = ((e.workflow || {}).name || '?') + '|' + (e.execution.lastNodeExecuted || '?');
    const o = open[key];
    if (o && now - o.last < QUIET) { o.count += 1; o.last = now; continue; }
    open[key] = { count: 1, first: now, last: now };
    out.push(it);
  } else {
    for (const key of Object.keys(open)) {
      const o = open[key];
      if (now - o.last < QUIET) continue;
      const [w, n] = key.split('|');
      out.push({ json: { chat_id: e.chat_id, recovery: true, text: ['<b>GoServe back to normal</b>', 'Workflow: ' + esc(w), 'Node: ' + esc(n), 'Back to normal after ' + o.count + (o.count === 1 ? ' failure' : ' failures')].join('\n') } });
      delete open[key];
    }
  }
}
return out;
