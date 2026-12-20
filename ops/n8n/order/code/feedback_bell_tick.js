// MAIN 35, node "Tick" (story #2005): the schedule carries no body, so this item says how many notes to take. The Config values travel on.
const j = $input.first().json;
return [{ json: { kill_switch: j.kill_switch === true, dry_run: j.dry_run !== false, supabase_url: j.supabase_url, env: j.env, chat_id: j.chat_id, rpc_body: { p_limit: j.cap } } }];
