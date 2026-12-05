# Epic #1953, security: staff rights come only from a Google identity on an account with no password. With "Confirm email" off, a password sign-up
# counts as a confirmed email, so before this file anyone could type the owner's email or an invited email with any password and get admin, kitchen or rider.
# Every check ends in ROLLBACK. SKIP_MIG=1 runs against the database as it is (the red run).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_staff_google_only.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261206130000_staff_rights_google_only.sql")).read()
U = "00000000-0000-0000-0000-00000000c1b1"
OWNER = "owner.test@example.com"   # the real owner row exists on dev, so owner_email() is pointed here inside the rolled-back transaction
AS_OWNER = f"create or replace function owner_email() returns text language sql immutable as $$ select '{OWNER}'::text $$"
INVITED = "cook.invited@example.com"


def run(*stmts):
    return sql("begin; " + "; ".join(s for s in (AS_OWNER, MIG, *stmts) if s) + "; rollback;")


def user(email, provider="email", password=True, uid=U):
    pw = "'$2a$10$abcdefghijklmnopqrstuuabcdefghijklmnopqrstuvwxyzabcde'" if password else "''"
    meta = json.dumps({"provider": provider, "providers": [provider]})
    return (f"insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, encrypted_password, raw_app_meta_data, created_at, updated_at) "
            f"values ('{uid}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '{email}', now(), {pw}, '{meta}'::jsonb, now(), now())")


def identity(email, provider, uid=U):
    data = json.dumps({"sub": uid, "email": email})
    return (f"insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at) "
            f"values ('{provider}-{uid}', '{uid}', '{data}'::jsonb, '{provider}', now(), now())")


def google(email, uid=U):
    return [user(email, "google", password=False, uid=uid), identity(email, "google", uid)]


def invite(email=INVITED):
    return f"insert into staff_invites (email, kind, kitchen_id) select '{email}', 'kitchen', id from kitchens limit 1"


def as_user(*body, uid=U):
    return ["set local role authenticated", f"select set_config('request.jwt.claims', '{{\"sub\":\"{uid}\",\"role\":\"authenticated\"}}', true)", *body]


def last(r, key):
    return r[-1][key] if isinstance(r, list) and r else r


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class StaffGoogleOnly(unittest.TestCase):
    def test_a_password_sign_up_of_the_owner_email_is_refused(self):
        self.assertIn("staff_email_needs_google", str(run(user(OWNER))))

    def test_a_password_sign_up_of_an_invited_email_is_refused(self):
        self.assertIn("staff_email_needs_google", str(run(invite(), user(INVITED))))

    def test_a_password_user_with_the_owner_email_is_not_admin(self):
        # The row may exist from before this file (Confirm email was on then); the refusal above stops new ones. is_admin must still say no.
        # The provider says google so the sign-up refusal lets it in, but the account has a password and an email identity.
        r = run(user(OWNER, "google"), identity(OWNER, "email"), identity(OWNER, "google"), *as_user("select is_admin() as a"))
        self.assertIs(last(r, "a"), False)

    def test_a_password_user_then_invited_then_google_linked_claims_nothing(self):
        r = run(user("late@example.com"), invite("late@example.com"), identity("late@example.com", "email"), identity("late@example.com", "google"),
                *as_user("select claim_my_invites() as n"))
        self.assertEqual(last(r, "n"), -1)

    def test_a_google_only_user_with_an_open_invite_still_claims_on_the_first_sign_in(self):
        r = run(invite(), *google(INVITED), f"select (select count(*) from kitchen_staff where user_id = '{U}') n")
        self.assertEqual(last(r, "n"), 1)

    def test_the_gate_check_still_claims_for_a_google_only_user(self):
        # The invite came after the first sign-in: the staff app's check on open claims it.
        r = run(*google(INVITED), invite(), *as_user("select claim_my_invites() as n"))
        self.assertEqual(last(r, "n"), 1)

    def test_the_owner_with_google_only_is_admin(self):
        r = run(*google(OWNER), *as_user("select is_admin() as a"))
        self.assertIs(last(r, "a"), True)

    def test_an_admins_row_stays_admin_whatever_the_identities(self):
        r = run(*google("second.admin@example.com"), f"insert into admins (user_id) values ('{U}')", *as_user("select is_admin() as a"))
        self.assertIs(last(r, "a"), True)

    def test_the_admin_cannot_add_a_password_account_as_staff(self):
        admin = "00000000-0000-0000-0000-00000000c1b2"
        r = run(*google("boss@example.com", uid=admin), f"insert into admins (user_id) values ('{admin}')", user("pw.cook@example.com"),
                *as_user("select admin_add_person('pw.cook@example.com', 'admin', null) as v", uid=admin))
        self.assertIn("staff_needs_google", str(r))

    def test_the_admin_still_adds_a_google_account_at_once(self):
        admin = "00000000-0000-0000-0000-00000000c1b2"
        r = run(*google("boss@example.com", uid=admin), f"insert into admins (user_id) values ('{admin}')", *google("g.cook@example.com"),
                *as_user("select admin_add_person('g.cook@example.com', 'admin', null) as v", uid=admin))
        self.assertEqual(last(r, "v"), {"invited": False})

    def test_the_staff_function_cannot_add_a_password_account(self):
        admin = "00000000-0000-0000-0000-00000000c1b2"
        r = run(*google("boss@example.com", uid=admin), f"insert into admins (user_id) values ('{admin}')", user("pw.cook@example.com"),
                f"select staff_add_v2('{admin}', (select id from kitchens limit 1), '{U}', 'staff') as v")
        self.assertEqual(last(r, "v").get("error"), "staff_needs_google")

    def test_customer_sign_ups_are_untouched(self):
        for rows in ([user("asha@example.com")], [user(None, "anonymous", password=False).replace("'None'", "null")], google("ravi@example.com")):
            self.assertIsInstance(run(*rows, "select 1 as ok"), list, rows[0][:60])


if __name__ == "__main__":
    unittest.main()
