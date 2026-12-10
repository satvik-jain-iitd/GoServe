// MAIN 35, node "Expand notes" (story #2005): one item per customer note not yet told, in the shape GS SUB 18 takes (no picture).
// A database error or an empty list gives no item, so nothing is sent and nothing is marked; the run log shows the status.
const t = $('Tick').first().json;
const r = $input.first().json;
const rows = r.statusCode === 200 && r.body && Array.isArray(r.body.rows) ? r.body.rows : [];
return rows.map((row) => ({ json: { id: row.id, row, image_b64: '', has_image: false, drive_ready: false, drive_folder_id: '', chat_id: t.chat_id, env: t.env, supabase_url: t.supabase_url, dry_run: t.dry_run } }));
