// SUB 18, node "Result" (story #2005): hand back the note id and whether Telegram took the message (it answers with a message id).
// "Notify owner" goes on after an error, so a refused message arrives here as an error item: told is false and the caller does not mark it.
const s = $('Start').first().json;
const j = $input.first().json || {};
return [{ json: { id: s.id, told: Boolean(j.message_id || (j.result && j.result.message_id)) } }];
