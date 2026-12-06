# Story #1959 (S6 of epic #1953): who owns a confirmed phone number, and is that user staff. The otp function asks this before it signs a guest in as
# the number's owner; staff (kitchen, rider, admin) are refused on the server. Only the service role may call it.
# Every check ends in ROLLBACK. SKIP_MIG=1 runs against the database as it is (the red run, and CI where it is in).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_otp_phone_owner.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261206110000_otp_phone_owner.sql")).read()
U = "00000000-0000-0000-0000-00000000c1a1"
PHONE = "919000011111"


def run(*stmts):
    out = sql("begin; " + "; ".join(s for s in (MIG, *stmts) if s) + "; rollback;")
    return out


def user(confirmed=True):
    at = "now()" if confirmed else "null"
    return (f"insert into auth.users (id, instance_id, aud, role, phone, phone_confirmed_at, created_at, updated_at) "
            f"values ('{U}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '{PHONE}', {at}, now(), now())")


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class PhoneOwner(unittest.TestCase):
    def ask(self, *setup):
        r = run(*setup, f"select otp_phone_owner_v2('{PHONE}') as o")
        return r[-1]["o"] if isinstance(r, list) else r

    def test_a_customer_with_a_confirmed_number_is_found(self):
        self.assertEqual(self.ask(user()), {"id": U, "staff": False})

    def test_an_unconfirmed_number_or_no_user_is_nobody(self):
        self.assertIsNone(self.ask(user(confirmed=False)))
        self.assertIsNone(self.ask())

    def test_kitchen_rider_and_admin_are_staff(self):
        self.assertTrue(self.ask(user(), f"insert into admins (user_id) values ('{U}')")["staff"])
        self.assertTrue(self.ask(user(), f"insert into riders (user_id) values ('{U}')")["staff"])
        self.assertTrue(self.ask(user(), f"insert into kitchen_staff (kitchen_id, user_id) select id, '{U}' from kitchens limit 1")["staff"])

    def test_only_the_service_role_may_ask(self):
        for who in ("set local role anon", "set local role authenticated"):
            self.assertIn("permission denied", str(run(who, f"select otp_phone_owner_v2('{PHONE}')")), who)


if __name__ == "__main__":
    unittest.main()
