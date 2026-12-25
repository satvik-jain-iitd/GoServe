-- Story F6-S11 (epic F6): the consent lines table.
-- Not applied. Needs the owner's yes. Test server only. Safe to run twice.
-- What it keeps: one line per yes or no. Who (user_id), as what (customer or rider), to which purpose (P1 to P6),
-- which notice they saw (notice_version), the answer (given true or false), and the time (at).
-- A withdraw is a new line with given false. A line is never changed or deleted by a person.
-- The shape matches ConsentLine in packages/brain/src/consent.ts (F6-S08), in snake_case.
-- The purpose ids are PurposeId of packages/brain/src/purposes.ts (P1 to P6).
-- Who writes: only consent_set_v1 (F6-S16, a later file) and the service role. No one signed in gets
--   insert, update or delete rights on the table.
-- Who reads: a signed-in person reads only their own lines (user_id = auth.uid()), by one named policy.
-- Personal data: only the user id, no name, phone or address. The lines go with the account (on delete cascade).
-- Not touched: any web table or function. The web keeps no consent today.
-- Web refs (origin/main d7bd1305):
--   user_id references auth.users on delete cascade, supabase/migrations/20261027140000_addresses.sql:7;
--   own-row read (user_id = auth.uid()), supabase/migrations/20261027140000_addresses.sql:21-23;
--   the `revoke all` style, supabase/migrations/20261108230000_area_requests.sql:12-13.
--   The names consent_lines and consent_set_v1 are not used on the web (no migration has the word consent).

create table if not exists consent_lines (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('customer', 'rider')),
  purpose text not null check (purpose in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6')),
  notice_version text not null,
  given boolean not null,
  at timestamptz not null default now()
);
create index if not exists consent_lines_user_at on consent_lines (user_id, at);

-- Security: closed, then one read right for a person's own lines. No insert, update or delete grant.
alter table consent_lines enable row level security;
revoke all on consent_lines from public, anon, authenticated;
grant select on consent_lines to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'consent_lines' and policyname = 'consent_lines_own_read') then
    create policy consent_lines_own_read on consent_lines for select to authenticated using (user_id = auth.uid());
  end if;
end $$;

-- undo: drop policy if exists consent_lines_own_read on consent_lines;
-- undo: drop table if exists consent_lines;
