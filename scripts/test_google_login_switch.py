# Design review CR-0052 (22 Dec 2026): the Google sign-in switch. One settings row, google_login_on, off at start, public read like otp_login_on.
# Every check ends in ROLLBACK. The new migration runs inside the same transaction (SKIP_MIG=1 runs against the database as it is: the red run, and CI where it is in).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_google_login_switch.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
NEW = "20261225100000_google_login_switch.sql"
NEW_SQL = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", NEW)).read()
ADMIN = "00000000-0000-0000-0000-0000000000a9"
NOBODY = "00000000-0000-0000-0000-0000000000b9"


def run(*stmts):
    out = sql("begin; " + "; ".join(s for s in (NEW_SQL, *stmts) if s) + "; rollback;")
    return out


def as_user(uid, body):
    return f"set local role authenticated; select set_config('request.jwt.claim.sub', '{uid}', true); {body}; reset role"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class GoogleSwitch(unittest.TestCase):
    def test_the_google_switch_starts_off(self):
        r = run("select value from settings where name = 'google_login_on'")
        self.assertEqual(r[-1]["value"], False, r)

    def test_it_holds_only_a_boolean(self):
        for v in ("1", '"yes"', "null"):
            self.assertIn("violates", str(run(f"update settings set value = '{v}'::jsonb where name = 'google_login_on'")), v)

    def test_a_customer_reads_the_google_switch_but_not_the_closed_rows(self):
        for who in ("set local role anon", "set local role authenticated"):
            r = run(who, "create temp table seen as select name from settings", "reset role", "select name from seen order by name")
            names = [x["name"] for x in r]
            self.assertIn("google_login_on", names, (who, r))
            self.assertNotIn("swap_discount_pct", names, (who, r))

    def test_an_admin_flips_it_and_it_is_stamped(self):
        r = run(f"insert into admins (user_id) values ('{ADMIN}')", as_user(ADMIN, "create temp table g as select google_login_set_v2(true) as v"),
                "select value, updated_by from settings where name = 'google_login_on'")
        self.assertEqual(r[-1]["value"], True, r)
        self.assertEqual(r[-1]["updated_by"], ADMIN, r)

    def test_a_customer_cannot_flip_or_read_it_through_the_functions(self):
        for call in ("google_login_set_v2(true)", "google_login_get_v2()"):
            self.assertIn("not_admin", str(run(as_user(NOBODY, f"select {call}"))), call)
        self.assertIn("permission denied", str(run("set local role anon", "select google_login_set_v2(true)")))


if __name__ == "__main__":
    unittest.main()
