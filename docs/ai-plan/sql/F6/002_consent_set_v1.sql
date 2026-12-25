-- Story F6-S16 (epic F6): one server function saves a consent line.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- Apply after 001_consent_lines.sql (F6-S11), which makes the table.
-- What it does: consent_set_v1 adds one line to consent_lines for the person signed in.
--   The person is auth.uid(), never a parameter. The time is now(), never a parameter.
--   The role is rider when the person is in riders, else customer.
--   Wrong input is an answer, not an error: {ok: false, error} with not_signed_in, bad_purpose, bad_notice or bad_given.
--   A missing answer (p_given null) is refused as bad_given: consent is never guessed.
--   A good call answers {ok: true}.
-- Who may call: authenticated only. Execute is revoked from public and anon.
-- Who writes the table: only this function (security definer) and the service role. 001 gives no one signed in
--   an insert right.
-- Personal data (F6): it stores only the user id, the purpose, the notice version, the answer and the time.
--   No name, phone or address. The line goes with the account (on delete cascade, in 001).
-- Partner files: docs/ai-plan/sql/F6/001_consent_lines.sql (the table); packages/brain/src/consent.ts (ConsentLine)
--   and packages/brain/src/purposes.ts (P1 to P6).
-- Not touched: any web table or function. The name consent_set_v1 is not used on the web.
-- Web refs (origin/main d7bd1305):
--   answer style ({ok: false, error} as jsonb, v_me := auth.uid()), supabase/migrations/20261116110000_delete_clears_requests_codes.sql:13-22,45;
--   rider check exists (select 1 from riders where user_id = ...), same file :21;
--   revoke execute from public, anon then grant to authenticated, same file :47-48;
--   riders.user_id uuid primary key, app/supabase/migrations/0013_city_model.sql:17-18.

create or replace function consent_set_v1(p_purpose text, p_given boolean, p_notice_version text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;
  if p_purpose is null or p_purpose not in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6') then
    return jsonb_build_object('ok', false, 'error', 'bad_purpose');
  end if;
  if p_notice_version is null or btrim(p_notice_version) = '' then
    return jsonb_build_object('ok', false, 'error', 'bad_notice');
  end if;
  if p_given is null then
    return jsonb_build_object('ok', false, 'error', 'bad_given');
  end if;
  insert into consent_lines (user_id, role, purpose, notice_version, given, at)
  values (
    v_me,
    case when exists (select 1 from riders where user_id = v_me) then 'rider' else 'customer' end,
    p_purpose,
    p_notice_version,
    p_given,
    now()
  );
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function consent_set_v1(text, boolean, text) from public, anon;
grant execute on function consent_set_v1(text, boolean, text) to authenticated;

-- undo: drop function if exists consent_set_v1(text, boolean, text);
