// ERR 00, node "Format message": a short Telegram message for the owner, one per item. User text is escaped for Telegram HTML (rulebook 72).
const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const items = $input.all();
if (!items.length) return [];
return items.map((it) => {
  const e = it.json || {};
  if (e.text) return { json: { chat_id: e.chat_id, text: e.text } };   // story 1888: the back to normal line is already written by Dedupe
  const ex = e.execution || {};
  const text = ['<b>GoServe workflow error</b>', 'Workflow: ' + esc((e.workflow || {}).name), 'Node: ' + esc(ex.lastNodeExecuted),
    'Error: ' + esc((ex.error || {}).message), 'Execution: ' + esc(ex.id)].join('\n');
  return { json: { chat_id: e.chat_id, text } };
});
