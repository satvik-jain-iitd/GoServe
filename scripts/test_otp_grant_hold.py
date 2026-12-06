# Epic #1953, S6 (#1959): a phone-code sign-in to an existing account never changes the password state of that account.
# The otp grant needs a one-time password for the password grant. otp_grant_begin_v1 saves the account's own hash once (a customer's own password,
# or empty) and sets the one-time one; otp_grant_end_v1 puts the saved hash back. A second grant while one is running is refused; a hold left by a
# crashed grant (older than 60 seconds) is taken over and still keeps the first saved hash. Only the service role may call them.
# Every check ends in ROLLBACK. SKIP_MIG=1 runs against the database as it is (the red run).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_otp_grant_hold.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261206140000_otp_grant_hold.sql")).read()
U = "00000000-0000-0000-0000-00000000c1c1"
OWN = "$2a$10$ownpasswordhashownpasswordhashownpasswordhashownpasswo"


def run(*stmts):
    return sql("begin; " + "; ".join(s for s in (MIG, *stmts) if s) + "; rollback;")


def user(pw):
    v = "null" if pw is None else f"'{pw}'"
    return (f"insert into auth.users (id, instance_id, aud, role, phone, phone_confirmed_at, encrypted_password, created_at, updated_at) "
            f"values ('{U}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '919000022222', now(), {v}, now(), now())")


PW = f"(select encrypted_password from auth.users where id = '{U}')"


def last(r, k):
    return r[-1][k] if isinstance(r, list) and r else r


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class GrantHold(unittest.TestCase):
    def test_a_customer_password_is_back_after_the_grant(self):
        r = run(user(OWN), f"select otp_grant_begin_v1('{U}', 'one-time-secret')", f"select {PW} <> '{OWN}' as changed",
                f"select otp_grant_end_v1('{U}')", f"select {PW} as pw")
        self.assertEqual(r[-1]["pw"], OWN, r)

    def test_the_one_time_password_is_a_bcrypt_hash_of_the_secret(self):
        r = run(user(None), f"select otp_grant_begin_v1('{U}', 'one-time-secret') as ok",
                f"select {PW} = extensions.crypt('one-time-secret', {PW}) as match")
        self.assertIs(last(r, "match"), True)

    def test_an_empty_password_is_empty_again(self):
        for start in (None, ""):
            r = run(user(start), f"select otp_grant_begin_v1('{U}', 'one-time-secret')", f"select otp_grant_end_v1('{U}')",
                    f"select coalesce({PW}, '') as pw")
            self.assertEqual(last(r, "pw"), "", start)

    def test_a_second_grant_while_one_runs_is_refused_and_the_first_saved_hash_wins(self):
        r = run(user(OWN), f"select otp_grant_begin_v1('{U}', 'first') as a", f"select otp_grant_begin_v1('{U}', 'second') as b",
                f"select otp_grant_end_v1('{U}')", f"select {PW} as pw")
        self.assertEqual(r[-1]["pw"], OWN, r)
        r = run(user(OWN), f"select otp_grant_begin_v1('{U}', 'first')", f"select otp_grant_begin_v1('{U}', 'second') as b")
        self.assertIs(last(r, "b"), False)

    def test_a_stale_hold_is_taken_over_and_still_keeps_the_first_hash(self):
        r = run(user(OWN), f"select otp_grant_begin_v1('{U}', 'crashed')", f"update otp_grant_holds set at = now() - interval '2 minutes' where user_id = '{U}'",
                f"select otp_grant_begin_v1('{U}', 'next') as ok", f"select otp_grant_end_v1('{U}')", f"select {PW} as pw")
        self.assertEqual(r[-1]["pw"], OWN, r)

    def test_the_sweep_puts_back_a_stale_hold_so_the_customer_password_works_again(self):
        # Reviewer, 6 Dec 2026: a grant that died (no end) leaves the one-time hash on the account; the otp routes sweep at their start.
        r = run(user(OWN), f"select otp_grant_begin_v1('{U}', 'crashed')", f"update otp_grant_holds set at = now() - interval '61 seconds' where user_id = '{U}'",
                "select otp_grant_sweep_v1()", f"select {PW} as pw, (select count(*) from otp_grant_holds where user_id = '{U}') as holds")
        self.assertEqual((r[-1]["pw"], r[-1]["holds"]), (OWN, 0), r)

    def test_the_sweep_leaves_a_running_grant_alone(self):
        r = run(user(OWN), f"select otp_grant_begin_v1('{U}', 'running')", "select otp_grant_sweep_v1()",
                f"select {PW} <> '{OWN}' as one_time, (select count(*) from otp_grant_holds where user_id = '{U}') as holds")
        self.assertEqual((r[-1]["one_time"], r[-1]["holds"]), (True, 1), r)

    def test_only_the_service_role_may_call_them(self):
        for who in ("set local role anon", "set local role authenticated"):
            self.assertIn("permission denied", str(run(user(OWN), who, f"select otp_grant_begin_v1('{U}', 'x')")), who)
            self.assertIn("permission denied", str(run(user(OWN), who, f"select otp_grant_end_v1('{U}')")), who)
            self.assertIn("permission denied", str(run(user(OWN), who, "select otp_grant_sweep_v1()")), who)


if __name__ == "__main__":
    unittest.main()
