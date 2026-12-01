-- Item 5 (QA 30 Nov): the trace logged only "web: 0 sent". The native FCM and APNs sends left no line, so a phone push could not be followed in order_trace.
-- The push function now reports each native send here: one line per notify, push_sent or push_failed, with the counts. No key, token or address is written.
create function push_native_trace_v2(p_order uuid, p_status text, p_sent int, p_failed int, p_forgotten int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform trace_write(p_order, 'db', case when p_failed > 0 and p_sent = 0 then 'push_failed' else 'push_sent' end, p_status,
    'native: ' || p_sent || ' sent, ' || p_failed || ' failed, ' || p_forgotten || ' forgotten', null);
end $$;
revoke all on function push_native_trace_v2(uuid, text, int, int, int) from public, anon, authenticated;
grant execute on function push_native_trace_v2(uuid, text, int, int, int) to service_role;
