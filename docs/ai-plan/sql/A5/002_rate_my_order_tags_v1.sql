-- Story A5-S22 (epic A5): a customer saves the problem tags of the food or the rider of their own delivered order.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. It makes one function, rate_my_order_tags_v1. It adds no table and changes no web function.
-- Who calls: a signed-in customer (role authenticated). The caller is auth.uid(), never a parameter.
--   The order must be the caller's own (orders.session_id = auth.uid()::text) and delivered.
-- What it checks, in order: the order (order_not_found), delivered (not_delivered), the field (invalid_field),
--   at most 7 tags (too_many), every tag on that row's list of rating_tags@1 (bad_tag),
--   and the saved score of that row is there and 3 or less (score_too_high).
-- Refusals are answers, not exceptions: { ok: false, error, message }, as in rate_order_v3.
-- What it writes: one row in order_rating_tags (tags_version 'rating_tags@1', source 'picked').
--   Same tags as the newest picked row of that order and field: { ok: true } and nothing is written.
--   No row yet counts as an empty list. An empty list after saved tags clears them with a new row.
-- Who reads: nobody here. order_rating_tags stays closed; this function is its only way in for a customer.
-- Personal data: by_session is the auth.uid() text only. No name, phone or address is read or kept.
--   F6 owns how long order_rating_tags rows are kept (see 001_rating_tags.sql).
-- The tag codes copy packages/brain/src/ratingTags.ts (RATING_TAGS) word for word.
-- Partner files: 001_rating_tags.sql (the table). Not touched: rate_my_order_v1, my_order_rating_v1, order_ratings.
-- Web refs (origin/main d7bd1305):
--   orders id, session_id, status, 'delivered', app/supabase/migrations/0001_schema.sql:19-25.
--   order_ratings order_id (one row per order), food_score, rider_score, supabase/migrations/20261028020000_order_ratings.sql:4-7.
--   food_score may be empty, supabase/migrations/20261207120000_order_rating_change.sql:24.
--   shape copied: rate_order_v3, supabase/migrations/20261207120000_order_rating_change.sql:35-71.
--   shape copied: rate_my_order_v1 (auth.uid() as the caller), supabase/migrations/20261207130000_rate_my_order.sql:6-15.
--   The name rate_my_order_tags_v1 is not used on the web.

create or replace function rate_my_order_tags_v1(p_order uuid, p_field text, p_tags text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o orders;
  v_tags text[] := coalesce(p_tags, '{}');
  v_list text[];
  v_score integer;
  v_last text[];
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  select * into o from orders where id = p_order and session_id = auth.uid()::text;
  if o.id is null then
    return jsonb_build_object('ok', false, 'error', 'order_not_found', 'message', 'This order was not found.');
  end if;
  if o.status <> 'delivered' then
    return jsonb_build_object('ok', false, 'error', 'not_delivered', 'message', 'You can rate an order once it is delivered.');
  end if;
  if p_field is null or p_field not in ('food', 'rider') then
    return jsonb_build_object('ok', false, 'error', 'invalid_field', 'message', 'Tag the food or the rider.');
  end if;
  if cardinality(v_tags) > 7 then
    return jsonb_build_object('ok', false, 'error', 'too_many', 'message', 'Pick 7 tags or fewer.');
  end if;
  -- rating_tags@1, the same codes and order as packages/brain/src/ratingTags.ts.
  v_list := case p_field
    when 'food' then array['missing_item', 'wrong_item', 'spilled', 'cold', 'taste', 'small_portion', 'other']
    else array['late', 'rude', 'ignored_note', 'hard_to_reach', 'other'] end;
  if exists (select 1 from unnest(v_tags) t where t is null or t <> all (v_list)) then
    return jsonb_build_object('ok', false, 'error', 'bad_tag', 'message', 'That tag is not on the list.');
  end if;
  select case p_field when 'food' then food_score else rider_score end into v_score from order_ratings where order_id = o.id;
  -- 3 mirrors rating_ask@1 askTagsAtOrBelow (packages/brain/src/rating.params.ts).
  if v_score is null or v_score > 3 then
    return jsonb_build_object('ok', false, 'error', 'score_too_high', 'message', 'Tags are for a score of 3 or less.');
  end if;
  select t.tags into v_last from order_rating_tags t
  where t.order_id = o.id and t.field = p_field and t.source = 'picked'
  order by t.at desc, t.id desc limit 1;
  if coalesce(v_last, '{}') = v_tags then
    return jsonb_build_object('ok', true);   -- the same tags again: nothing is written
  end if;
  insert into order_rating_tags (order_id, field, tags, tags_version, source, by_session)
  values (o.id, p_field, v_tags, 'rating_tags@1', 'picked', auth.uid()::text);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function rate_my_order_tags_v1(uuid, text, text[]) from public, anon, authenticated;
grant execute on function rate_my_order_tags_v1(uuid, text, text[]) to authenticated;

-- undo:
-- drop function if exists rate_my_order_tags_v1(uuid, text, text[]);
