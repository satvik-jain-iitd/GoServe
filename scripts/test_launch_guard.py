# Story #1963 (S10 of epic #1953): the launch guard for the fixed test code. The nightly run reads prod (names of the function secrets, and the settings row
# live_customers) and is red when the fixed code could meet a real customer: OTP_FIXED_CODE with live_customers on, or OTP_FIXED_CODE beside a real SMS sender.
# Run: python3 -m unittest scripts/test_launch_guard.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from launch_guard import reasons, main


class Guard(unittest.TestCase):
    def test_quiet_while_testing(self):
        self.assertEqual(reasons({"OTP_FIXED_CODE"}, live=False), [])
        self.assertEqual(reasons(set(), live=True), [])

    def test_red_with_the_fixed_code_and_live_customers(self):
        r = reasons({"OTP_FIXED_CODE"}, live=True)
        self.assertEqual(len(r), 1)
        self.assertIn("live_customers", r[0])
        self.assertIn("OTP_FIXED_CODE", r[0])

    def test_the_fixed_code_may_stand_beside_a_real_sender_only_with_listed_numbers(self):
        # Owner, 1 Jan 2027: our test number and the app shop's keep the fixed code beside a real sender.
        self.assertEqual(reasons({"OTP_FIXED_CODE", "OTP_SMS_PROVIDER", "OTP_TEST_NUMBERS"}, live=False, capped=True), [])
        r = reasons({"OTP_FIXED_CODE", "OTP_SMS_PROVIDER"}, live=False, capped=True)
        self.assertEqual(len(r), 1)
        self.assertIn("OTP_TEST_NUMBERS", r[0])

    def test_red_with_a_real_sender_while_prod_has_no_per_caller_cap(self):
        r = reasons({"OTP_SMS_PROVIDER"}, live=False, capped=False)
        self.assertEqual(len(r), 1)
        self.assertIn("#1966", r[0])
        self.assertEqual(reasons({"OTP_SMS_PROVIDER"}, live=False, capped=True), [])

    def test_red_with_the_email_way_on_and_live_customers_while_the_sign_up_proves_nothing(self):
        # Loan of epic 1953: an email sign-up does not prove the email is the person's own (no mail sender yet, #1968). Fine while testing.
        self.assertEqual(reasons(set(), live=False, email=True), [])
        r = reasons(set(), live=True, email=True)
        self.assertEqual(len(r), 1)
        self.assertIn("#1968", r[0])
        self.assertIn("email_login_on", r[0])

    def test_every_reason_is_named(self):
        self.assertEqual(len(reasons({"OTP_FIXED_CODE", "OTP_SMS_PROVIDER"}, live=True, email=True)), 4)

    def test_main_exits_1_and_names_the_reason(self):
        out = []
        code = main(read=lambda: ({"OTP_FIXED_CODE"}, True, False, True), say=out.append)
        self.assertEqual(code, 1)
        self.assertTrue(any("live_customers" in o for o in out), out)

    def test_main_exits_0_when_quiet_and_never_prints_a_value(self):
        out = []
        self.assertEqual(main(read=lambda: ({"OTP_FIXED_CODE"}, False, False, True), say=out.append), 0)
        self.assertFalse(any("123456" in o for o in out), out)

    def test_a_failed_read_is_red_not_quiet(self):
        out = []
        def boom():
            raise RuntimeError("401")
        self.assertEqual(main(read=boom, say=out.append), 1)


class Workflow(unittest.TestCase):
    """The guard runs in its own scheduled workflow, never in the nightly run (that one is dev only, story 1864)."""
    W = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".github", "workflows")

    def test_its_own_scheduled_job_runs_the_guard_with_the_management_token_only(self):
        t = open(os.path.join(self.W, "launch-guard.yml")).read()
        self.assertIn("schedule:", t)
        self.assertIn("python3 scripts/launch_guard.py", t)
        self.assertIn("secrets.SUPABASE_ACCESS_TOKEN", t)
        self.assertNotIn("SERVICE_ROLE", t)
        self.assertNotIn("pull_request", t)

    def test_the_privacy_page_no_longer_says_in_testing_so_the_guard_alone_holds_the_fixed_code_back(self):
        # Until 25 Dec 2026 the old Privacy page said "GoServe is in testing." while the fixed sign-in code was set. The approved text (CR-0155) has no such line,
        # and a shop's reviewer reads "testing" as an unfinished app. What keeps a fixed code from a live customer is the guard above, not a sentence.
        t = open(os.path.join(self.W, "..", "..", "app", "src", "legal", "pages.ts")).read() + open(os.path.join(self.W, "..", "..", "app", "src", "legal", "texts.ts")).read()
        self.assertNotIn("in testing", t)
        self.assertFalse(os.path.exists(os.path.join(self.W, "..", "..", "app", "public", "privacy", "index.html")))

    def test_the_nightly_run_stays_dev_only(self):
        self.assertNotIn("launch_guard", open(os.path.join(self.W, "nightly.yml")).read())


if __name__ == "__main__":
    unittest.main()
