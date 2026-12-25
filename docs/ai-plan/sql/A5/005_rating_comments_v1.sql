-- Epic A5, story A5-S25: old rating comments for golden set v1, with every digit taken out.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Proposal only. It makes one function, rating_comments_v1. It adds no table and changes no row.
-- What it gives: one row per rating that has a comment, rated in a time window.
-- Each row has the order id, the kitchen id, the food score, the rider score and the comment.
-- Every digit (0 to 9, and Hindi ० to ९) is taken out of the comment inside the select, on the server.
--   So no phone number or other digits ever leave the function.
-- Rated at is the last change of the row (updated_at), or the first save if that is empty.
-- The window is p_from up to, not including, p_to. A blank comment is left out.
-- Who may call: an admin only (is_admin()). Anyone else gets the error not_admin.
--   Who writes: nobody; it only reads.
-- No customer id, name, phone, address or place is sent back (no session_id, customer_name,
--   customer_phone, address, drop_lat, drop_lng). No rider id either.
-- Personal data: the comment is free text a customer typed. It may still hold a name.
-- F6 (the consent and data-keeping list) decides how long comments are kept and who may see them.
-- The owner must say yes to admins reading old comments before this is applied.
-- Web refs (origin/main d7bd1305):
--   order_ratings: order_id, food_score, rider_score, comment (up to 500 letters), created_at,
--     supabase/migrations/20261028020000_order_ratings.sql:4-10;
--   food_score may be empty, supabase/migrations/20261207120000_order_rating_change.sql:24;
--   order_ratings.updated_at, supabase/migrations/20261207120000_order_rating_change.sql:27;
--   orders.id, orders.kitchen_id, app/supabase/migrations/0001_schema.sql:19-21;
--   is_admin(), supabase/migrations/20261206130000_staff_rights_google_only.sql:21-25.
-- The kitchen id comes from orders (never empty), not order_ratings.kitchen_id (may be empty).

create or replace function rating_comments_v1(p_from timestamptz, p_to timestamptz)
returns table (order_id uuid, kitchen_id uuid, food_score int, rider_score int, comment text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin'; end if;
  return query
    select o.id,
           o.kitchen_id,
           r.food_score,
           r.rider_score,
           regexp_replace(r.comment, '[0-9०-९]', '', 'g')
    from order_ratings r
    join orders o on o.id = r.order_id
    where r.comment is not null
      and btrim(r.comment) <> ''
      and coalesce(r.updated_at, r.created_at) >= p_from
      and coalesce(r.updated_at, r.created_at) < p_to;
end $$;

revoke all on function rating_comments_v1(timestamptz, timestamptz) from public, anon;
grant execute on function rating_comments_v1(timestamptz, timestamptz) to authenticated;

-- undo:
-- drop function if exists rating_comments_v1(timestamptz, timestamptz);
