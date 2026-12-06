-- Story #1877: rows dev has by hand that some tests need. Only the CI DB job runs this, after every migration replayed; dev and prod never do.
-- 1) clear_allowed: the simulator writes only where this row is true. It is set by hand on dev and never on prod (20261107120000_sim_dev_only.sql).
insert into settings (name, value) values ('clear_allowed', 'true'::jsonb) on conflict (name) do update set value = 'true'::jsonb;
-- 2) the owner account (story #985) exists on dev and prod; an empty database has no users. The admins row is what 20261108100000_owner_admin.sql adds when the user exists.
insert into auth.users (id, email, email_confirmed_at, aud, role, instance_id)
values ('00000000-0000-0000-0000-00000000a0a0', owner_email(), now(), 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000')
on conflict do nothing;
-- epic 1953: the owner signs in with Google and has no password, as on dev (identities google and phone, 6 Dec 2026); is_admin() needs that (staff_ok_v1)
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select 'google-ci-owner', id, jsonb_build_object('sub', 'google-ci-owner', 'email', lower(email)), 'google', now(), now() from auth.users where lower(email) = owner_email()
on conflict do nothing;
insert into admins (user_id) select id from auth.users where email_confirmed_at is not null and lower(email) = owner_email() on conflict do nothing;
-- 3) dish_photos: dev holds 12 licensed photo rows loaded by hand; sim_seed takes a dish's photo from here. One CI-only row is enough for the tests.
insert into dish_photos (dish_n, image_url, image_credit, source_page, license, fetched_on)
values (1, 'https://example.com/ci-dish-1.webp', 'CI fixture', 'https://example.com/ci', 'by', '2026-12-01')
on conflict do nothing;
