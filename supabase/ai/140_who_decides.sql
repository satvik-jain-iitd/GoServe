-- Stage 9, web (CR-0146): what the page Who decides stands on, and the owner's yes for the promised minutes made real. Every seat starts with the rule.
-- Undo: drop trigger orders_a_ai_promise on orders; drop functions ai_promise_seat, admin_seats_v1.
create or replace function ai_promise_seat() returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  begin
    if new.promised_at is null and (select value ->> 'mode' from params where session_id = 'global' and key = 'seat:promise:' || new.kitchen_id::text order by version desc limit 1) = 'decide' then
      v := promise_p80_v1(new.kitchen_id, now());
      if v ->> 'ruleVersion' not like '%fallback%' and (v ->> 'promisedMin')::int between 25 and 60 then   -- too few orders at this hour: the rule decides
        new.promised_at := now() + make_interval(mins => (v ->> 'promisedMin')::int + busy_extra((select busy_until from kitchens where id = new.kitchen_id))); end if;
    end if;
  exception when others then raise warning 'ai_promise_seat: %', sqlerrm; end;   -- the order and its rule go on
  return new;
end $$;
revoke all on function ai_promise_seat() from public, anon, authenticated;
drop trigger if exists orders_a_ai_promise on orders;
create trigger orders_a_ai_promise before insert on orders for each row execute function ai_promise_seat();   -- by its name before orders_promise, which fills in what is still empty

create or replace function admin_seats_v1(p_kitchen uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_admin(), false) then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'seats', get_decision_seats_v1(p_kitchen) -> 'seats',
    'watching', to_jsonb(array(select 'promise' where coalesce((select value ->> 'mode' from params where session_id = 'global' and key = 'promise_rules' and kitchen_id is null order by version desc limit 1), 'off') <> 'off'
                         union select distinct l.kind from decision_lines l where l.kitchen_id = p_kitchen and l.shadow is not null and l.at > now() - interval '14 days')),
    'lines', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'kind', l.kind, 'at', l.at, 'kitchenId', l.kitchen_id, 'chose', l.chose, 'shadow', l.shadow, 'outcome', l.outcome) order by l.at) from (
        select * from decision_lines d where d.kitchen_id = p_kitchen and d.shadow is not null and d.at > now() - interval '60 days' order by d.at desc limit 3000) l), '[]'));
end $$;
revoke all on function admin_seats_v1(uuid) from public, anon; grant execute on function admin_seats_v1(uuid) to authenticated;
