# Epic #1953, the email and password way (customer app only, owner, 6 Dec 2026). The otp function asks the database two things before it acts:
# email_state_v1 (what the email step shows: new, password or google) and email_signup_check_v1 (may this guest make an account for this email now).
# Both need the email switch on, both are capped per guest (and the sign-up per email too), and both refuse staff emails (staff sign in with Google).
# Every check ends in ROLLBACK. SKIP_MIG=1 runs against the database as it is (the red run).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_email_signin.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261206150000_email_signin.sql")).read()
G = "00000000-0000-0000-0000-00000000e1a1"   # the guest asking
U = "00000000-0000-0000-0000-00000000e1a2"   # an account that already has the email
OWNER = "owner.test@example.com"
AS_OWNER = f"create or replace function owner_email() returns text language sql immutable as $$ select '{OWNER}'::text $$"
ON = "update settings set value = 'true'::jsonb where name = 'email_login_on'"


def run(*stmts):
    return sql("begin; " + "; ".join(s for s in (AS_OWNER, MIG, *stmts) if s) + "; rollback;")


def account(email, provider, password):
    pw = "'$2a$10$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyzabcde'" if password else "''"
    data = json.dumps({"sub": U, "email": email})
    return [f"insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, encrypted_password, raw_app_meta_data, created_at, updated_at) "
            f"values ('{U}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '{email}', now(), {pw}, '{{\"provider\":\"{provider}\"}}'::jsonb, now(), now())",
            f"insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at) values ('{provider}-{U}', '{U}', '{data}'::jsonb, '{provider}', now(), now())"]


def state(email, *before):
    r = run(ON, *before, f"select email_state_v1('{G}', '{email}') as v")
    return r[-1]["v"] if isinstance(r, list) and r else r


def check(email, *before):
    r = run(ON, *before, f"select email_signup_check_v1('{G}', '{email}') as v")
    return r[-1]["v"] if isinstance(r, list) and r else r


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class EmailSignIn(unittest.TestCase):
    def test_a_new_email_is_new(self):
        self.assertEqual(state("asha.new@example.com"), {"ok": True, "state": "new"})

    def test_the_email_is_trimmed_and_lower_cased(self):
        self.assertEqual(state("  Asha@Example.com ", *account("asha@example.com", "email", True)), {"ok": True, "state": "password"})

    def test_a_password_account_is_password_and_a_google_only_account_is_google(self):
        self.assertEqual(state("asha@example.com", *account("asha@example.com", "email", True)), {"ok": True, "state": "password"})
        self.assertEqual(state("ravi@example.com", *account("ravi@example.com", "google", False)), {"ok": True, "state": "google"})

    def test_an_account_with_the_email_and_no_way_in_signs_in_another_way(self):
        self.assertEqual(state("phone@example.com", *account("phone@example.com", "phone", False)).get("error"), "email_other_way")

    def test_the_owner_and_invited_emails_are_staff(self):
        self.assertEqual(state(OWNER).get("error"), "not_a_customer")
        invite = "insert into staff_invites (email, kind, kitchen_id) select 'cook@example.com', 'kitchen', id from kitchens limit 1"
        self.assertEqual(state("cook@example.com", invite).get("error"), "not_a_customer")

    def test_off_switch_refuses_both(self):
        for fn in ("email_state_v1", "email_signup_check_v1"):
            r = run(f"update settings set value = 'false'::jsonb where name = 'email_login_on'", f"select {fn}('{G}', 'a@example.com') as v")
            self.assertEqual(r[-1]["v"].get("error"), "email_off", fn)

    def test_a_bad_email_is_refused(self):
        for bad in ("", "no-at-sign", "a@b", "x" * 250 + "@example.com"):
            self.assertEqual(state(bad).get("error"), "invalid_email", bad)

    def test_the_email_step_is_capped_per_guest(self):
        many = [f"select email_state_v1('{G}', 'n{i}@example.com')" for i in range(10)]
        self.assertEqual(state("eleventh@example.com", *many).get("error"), "too_many_tries")

    def test_the_sign_up_check_is_new_only_and_rechecks_the_state(self):
        self.assertEqual(check("asha.new@example.com"), {"ok": True})
        self.assertEqual(check("asha@example.com", *account("asha@example.com", "email", True)).get("error"), "email_in_use")
        self.assertEqual(check(OWNER).get("error"), "not_a_customer")

    def test_the_sign_up_is_capped_per_guest_and_per_email(self):
        tries = [f"select email_signup_check_v1('{G}', 's{i}@example.com')" for i in range(3)]
        self.assertEqual(check("fourth@example.com", *tries).get("error"), "too_many_tries")
        others = [f"select email_signup_check_v1('00000000-0000-0000-0000-0000000000{i:02d}', 'same@example.com')" for i in range(3)]
        self.assertEqual(check("same@example.com", *others).get("error"), "too_many_tries")

    def test_only_the_service_role_may_call_them(self):
        for who in ("set local role anon", "set local role authenticated"):
            for fn in ("email_state_v1", "email_signup_check_v1"):
                self.assertIn("permission denied", str(run(ON, who, f"select {fn}('{G}', 'a@example.com')")), (who, fn))


if __name__ == "__main__":
    unittest.main()
