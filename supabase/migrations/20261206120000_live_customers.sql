-- Story #1963 (S10 of epic #1953): the owner's switch that says real customers are on the app. Off at start. The nightly launch guard reads it:
-- with live_customers on, the fixed test code (OTP_FIXED_CODE) must be gone. Not public (no read policy): only the service role and the guard read it.
alter table settings add constraint settings_live_customers_rule check (name <> 'live_customers' or jsonb_typeof(value) = 'boolean');
insert into settings (name, value) values ('live_customers', 'false'::jsonb) on conflict (name) do nothing;
