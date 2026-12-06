# ADR-028: Auth path for phone codes

## Status

Proposed 6 Dec 2026 (epic #1953, story S6 #1959). The reviewer (goserve-qa) approved the path on 6 Dec 2026 with seven conditions (a to g below). The code ships in the one sign-in PR into `dev`.

## Date

2026-12-06.

## Context

Epic #1953 gives three ways to sign in: email, Google and mobile. The mobile way sends a 6 digit code. Our own `/otp` edge function sends and checks it (the SMS is not Supabase's). There is no real SMS sender yet. For testing, the owner's fixed code (`OTP_FIXED_CODE`) passes for a valid Indian mobile number.

The first time a guest confirms a number, `/otp/verify` links the number to the guest's own user. That already worked.

A returning number did not work. The number already belongs to an older user. The guest who typed the code is a new anonymous user. Before this ADR, verify answered `phone_in_use` and the person could not sign in again with their own number.

Supabase Auth has no server call that says "give me a session for this user". Its own phone sign-in needs Supabase's SMS provider, which we do not use.

## Decision

When verify finds the number in use, and the code was right, the server signs the caller in to the number's owner:

1. It reads who the caller is. Only a guest (an anonymous user) may go on. A signed-in caller gets the old refusal.
2. It finds the owner of the number (`otp_phone_owner_v2`, service role only). A staff owner (admin, rider or kitchen staff) or no owner gets 403 `not_a_customer`. Staff sign in with Google on the staff apps.
3. It saves the owner's own password hash and sets a one-time one (`otp_grant_begin_v1`): 32 random bytes, base64url. It runs the password grant (`/auth/v1/token?grant_type=password`) with the phone and that password. In `finally` it puts the saved hash back (`otp_grant_end_v1`), also when the grant failed. The account's password state is the same after. Changed 6 Dec 2026 (reviewer): the first version set a new random password through the Auth admin API, which wiped a customer's own password and left a phone-only account with a password nobody chose.
4. It answers `{ ok, signed_in, phone, session }`. The app sets the session, then moves the guest's orders with the guest's own token (`claim`). A failed claim says so to the person ("You are signed in. Your orders from before did not move.").

Conditions from the reviewer, and where each one is met:

- a. The one-time password is 32+ random bytes, never logged, never sent to the app, and overwritten after the grant, also on failure (`makeGrant` in `supabase/functions/otp/index.ts`, test in `index.test.ts`).
- b. Wrong codes are capped. Today: 5 tries per code and 3 sends per 10 minutes per number, in the database. There is no cap per caller. That is a loan, issue #1966, repaid before a real SMS sender is set. The launch guard (S10) turns red while `OTP_SMS_PROVIDER` is set on prod and names #1966.
- c. The caller must be a guest.
- d. Staff are refused on the server.
- e. Two verifies at once: one wins; the other gets 409 `sign_in_clash` with a true line.
- f. The claim runs after the session is set; a failed claim says so.
- g. The password grant with a phone needs the Phone provider on. It is on in dev. Prod is not read yet: an owner check before the switch goes on.
- h. Only one grant per account at a time: a second one gets `sign_in_clash`. A grant that died leaves a hold; holds older than 60 seconds are put back by `otp_grant_sweep_v1`, which every sign-in route calls first. If begin's answer cannot be read, end still runs. Tests: `scripts/test_otp_grant_hold.py`, `index.test.ts`.
- i. Staff rights come only from Google (S14, #1969). An account with a password or an email identity never gets admin, kitchen or rider rights (`staff_ok_v1`, migration `20261206130000`). A password sign-up of the owner's email, an invited email or a staff email is refused on the server. Reason: with "Confirm email" off, a password sign-up of the owner's email gave admin. The staff gates say so in one line. Staff sign-in screens show Google only.

## Other paths we looked at

- **Supabase's own phone OTP.** Needs Supabase's SMS provider and its pricing. We already own the send and the caps. Not taken.
- **A magic link made by the admin API (`generateLink`).** It is for email. A phone user has no email. Not taken.
- **Our own signed JWT.** Needs the JWT secret in the function and makes sessions Supabase cannot refresh. Not taken.

## Consequences

- One person keeps one account for one number, on any phone.
- The function holds the service key and briefly sets a password. Every step is in one function, with tests for each condition.
- The fixed test code makes any tester number sign in. The launch guard keeps it off prod when `live_customers` is on.
- When a real SMS sender comes, #1966 is built first.
