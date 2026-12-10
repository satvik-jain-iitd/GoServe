// MAIN 35, node "Told ids" (story #2005): SUB 18 hands back each note id and whether Telegram took it. Only those are marked told;
// a note Telegram refused stays untold and rings on the next tick. Nothing taken, no call.
const t = $('Tick').first().json;
const ids = $('Call SUB 18 Tell').all().map((x) => x.json).filter((x) => x && x.told === true && x.id).map((x) => x.id);
if (ids.length === 0) return [];
return [{ json: { supabase_url: t.supabase_url, rpc_body: { p_ids: ids } } }];
