-- #2074: a refund the gateway's balance cannot pay is asked again for hours. Only a person can add money, so the admin hears at the first such answer,
-- with the same alert (and the same tag) as a stuck one.
create function refund_short() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.state = 'due' and new.last_error ~* '(invalid request sent|enough balance)' then
    perform notice_admins('money_stuck', 'refund:' || new.id, 'stuck', new.order_id, null, jsonb_build_object('title', 'Money back did not go', 'said', 'x',
      'body', coalesce('No. ' || order_no(new.order_id) || '. ', '') || 'Tap to see why.', 'bad', true, 'url', '/admin/' || coalesce('?order_id=' || new.order_id, '')), ms(now()));
  end if;
  return new;
exception when others then
  raise warning 'refund_short: %', sqlerrm;   -- an alert that fails never stops the money
  return new;
end $$;
revoke all on function refund_short() from public, anon, authenticated;
create trigger refund_short after update of last_error on refunds for each row execute function refund_short();
