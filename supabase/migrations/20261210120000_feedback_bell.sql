-- Story #2005 (epic #2002): a new Help us improve note rings Telegram. GS MAIN 35 (n8n) runs once a minute: it takes the customer
-- notes not yet told, sends each through GS SUB 18, and marks only the ones Telegram took as told. A note that could not be sent
-- stays untold and rings on the next tick. Staff reports never ring. Only the service role (n8n) may call these.
-- Every note that is already here when this runs is marked told, so the first tick does not ring for old feedback.
-- Undo: drop function feedback_bell_told(uuid[]); drop function feedback_bell_take(integer); drop index feedback_untold; alter table feedback drop column told_at;

alter table feedback add column if not exists told_at timestamptz;
update feedback set told_at = now() where told_at is null;
create index if not exists feedback_untold on feedback (created_at) where told_at is null;

create or replace function feedback_bell_take(p_limit integer default 20) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'role', f.role, 'text', f.text, 'doing', f.doing, 'screen', f.screen, 'order_id', f.order_id, 'build', f.context->>'build'
  ) order by f.created_at), '[]'::jsonb))
  from (select * from feedback where told_at is null and role = 'customer' order by created_at
        limit least(greatest(coalesce(p_limit, 20), 1), 50)) f
$$;

create or replace function feedback_bell_told(p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  update feedback set told_at = now() where id = any(coalesce(p_ids, '{}')) and told_at is null;
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'marked', v_n);
end $$;

revoke all on function feedback_bell_take(integer) from public, anon, authenticated;
revoke all on function feedback_bell_told(uuid[]) from public, anon, authenticated;
grant execute on function feedback_bell_take(integer) to service_role;
grant execute on function feedback_bell_told(uuid[]) to service_role;
