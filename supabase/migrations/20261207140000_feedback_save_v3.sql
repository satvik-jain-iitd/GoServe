-- Story #2004 (epic #2002, owner 7 Dec 2026): feedback_save_v3. The body is feedback_save_v2's, with two changes:
-- a customer's note is at most 500 letters (staff stay at 2000), and a note carries its own id from the phone (note_id). The same id sent again by
-- the same person returns the first row's id and saves nothing new, so a note whose answer was lost is never saved twice. Two people may send the
-- same id: the rule is per person (session_id, note_id), so neither sees the other's row. A note with no id still saves (old pages).
-- feedback_save_v2 is not changed: notes already queued on phones still go through it.
-- Prod order: this file before the web build that calls feedback_save_v3.
-- Undo: drop function feedback_save_v3(text, text, uuid, text, text, jsonb, uuid); drop index feedback_note_once; alter table feedback drop column note_id;

-- The first object of this file is new, so the prod plan reads the file as not yet applied.
alter table feedback add column if not exists note_id uuid;
create unique index if not exists feedback_note_once on feedback (session_id, note_id) where note_id is not null;

create or replace function feedback_save_v3(p_role text, p_screen text, p_order uuid, p_doing text, p_text text, p_context jsonb default '{}'::jsonb, p_note uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
  v_text text := btrim(coalesce(p_text, ''));
  v_kitchen uuid;
  v_ctx jsonb := coalesce(p_context, '{}'::jsonb);
  v_id uuid;
  v_has boolean;
  v_ok boolean := true;
begin
  if v_me is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in', 'message', 'Sign in to send a note.');
  end if;
  -- the same note again (its answer was lost on the way back): the first row's id, nothing new saved, not counted in the hourly limit
  if p_note is not null then
    select id into v_id from feedback where session_id = v_me::text and note_id = p_note;
    if v_id is not null then
      return jsonb_build_object('ok', true, 'id', v_id);
    end if;
  end if;
  if p_role is null or p_role not in ('customer', 'kitchen', 'rider', 'ops', 'console')
     or p_doing is null or p_doing not in ('ordering', 'cooking', 'delivering', 'watching ops', 'installing', 'other')
     or coalesce(btrim(p_screen), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'bad_role_or_doing', 'message', 'This note could not be read.');
  end if;
  if char_length(btrim(p_screen)) > 80 then
    return jsonb_build_object('ok', false, 'error', 'screen_too_long', 'message', 'This note could not be sent.');
  end if;
  if char_length(v_text) = 0 then
    return jsonb_build_object('ok', false, 'error', 'text_empty', 'message', 'Write a few words first.');
  end if;
  if p_role = 'customer' and char_length(v_text) > 500 then   -- owner, 7 Dec 2026: "maximum 500 characters"
    return jsonb_build_object('ok', false, 'error', 'text_too_long', 'message', 'Keep the note under 500 letters.');
  end if;
  if char_length(v_text) > 2000 then
    return jsonb_build_object('ok', false, 'error', 'text_too_long', 'message', 'Keep the note under 2000 letters.');
  end if;
  if jsonb_typeof(v_ctx) <> 'object' or octet_length(v_ctx::text) > 8192 then
    return jsonb_build_object('ok', false, 'error', 'context_too_big', 'message', 'This note could not be sent.');
  end if;

  -- the role the caller really has
  if p_role = 'kitchen' then
    select exists (select 1 from kitchen_staff where user_id = v_me) into v_has;
  elsif p_role = 'rider' then
    select exists (select 1 from riders where user_id = v_me) into v_has;
  elsif p_role in ('ops', 'console') then
    v_has := coalesce(is_admin(), false);
  else
    v_has := true;   -- customer: any signed-in person, a guest too
  end if;
  if not v_has then
    return jsonb_build_object('ok', false, 'error', 'role_not_yours', 'message', 'This note could not be sent.');
  end if;

  -- the order, if one is named: the caller's own (customer), of his kitchen (kitchen), assigned to him (rider), any (admin)
  if p_order is not null then
    if coalesce(is_admin(), false) then
      select kitchen_id into v_kitchen from orders where id = p_order;
      v_ok := found;
    elsif p_role = 'customer' then
      select kitchen_id into v_kitchen from orders where id = p_order and session_id = v_me::text;
      v_ok := found;
    elsif p_role = 'kitchen' then
      select o.kitchen_id into v_kitchen from orders o where o.id = p_order and o.kitchen_id in (select kitchen_id from kitchen_staff where user_id = v_me);
      v_ok := found;
    elsif p_role = 'rider' then
      select kitchen_id into v_kitchen from orders where id = p_order and rider_id = v_me;
      v_ok := found;
    else
      v_ok := false;
    end if;
    if not v_ok then
      return jsonb_build_object('ok', false, 'error', 'order_not_yours', 'message', 'That order is not yours.');
    end if;
  end if;
  if v_kitchen is null and p_role = 'kitchen' then
    select kitchen_id into v_kitchen from kitchen_staff where user_id = v_me order by created_at limit 1;
  end if;

  if (select count(*) from feedback where session_id = v_me::text and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many', 'message', 'You have sent a lot of notes. Try again in an hour.');
  end if;

  insert into feedback (kitchen_id, session_id, role, screen, order_id, doing, text, context, note_id)
  values (v_kitchen, v_me::text, p_role, btrim(p_screen), p_order, p_doing, v_text, v_ctx, p_note)
  on conflict (session_id, note_id) where note_id is not null do nothing
  returning id into v_id;
  if v_id is null then   -- the same note landed a moment ago from a second call
    select id into v_id from feedback where session_id = v_me::text and note_id = p_note;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

revoke all on function feedback_save_v3(text, text, uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function feedback_save_v3(text, text, uuid, text, text, jsonb, uuid) to authenticated;
