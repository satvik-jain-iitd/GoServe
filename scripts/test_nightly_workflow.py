"""Story #1864 layer (c): shape checks on .github/workflows/nightly.yml. Run: python3 scripts/test_nightly_workflow.py
The nightly four-role run holds the dev SERVICE key, so the file must never reach prod, never run on a pull request, and never name a prod secret."""
import re, unittest
from pathlib import Path

W = Path(__file__).resolve().parent.parent / ".github/workflows/nightly.yml"


class Workflow(unittest.TestCase):
    def setUp(self):
        self.t = W.read_text()

    def test_runs_by_hand_and_nothing_else(self):   # owner, 24 Dec 2026: no suite starts by itself
        self.assertNotIn("schedule:", self.t)
        self.assertIn("workflow_dispatch:", self.t)
        for bad in ("pull_request", "pull_request_target", "push:", "issues:", "release:"):
            self.assertNotIn(bad, self.t, f"a pull request or push must never get the dev service key ({bad})")

    def test_uses_the_two_dev_secrets_and_no_prod_secret(self):
        for s in ("SUPABASE_GOSERVE_DEV_URL", "SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY"):
            self.assertIn("${{ secrets.%s }}" % s, self.t)
        self.assertNotRegex(self.t, r"(?i)prod", "the nightly run knows nothing about prod")
        self.assertEqual(sorted(set(re.findall(r"secrets\.([A-Z0-9_]+)", self.t))), ["SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY", "SUPABASE_GOSERVE_DEV_URL"])

    def test_has_the_least_permissions_and_a_time_limit(self):
        self.assertRegex(self.t, r"permissions:\s*\n\s*contents: read")
        self.assertRegex(self.t, r"timeout-minutes: \d+")

    def test_runs_the_nightly_config_in_the_app_folder(self):
        self.assertIn("working-directory: app", self.t)
        self.assertIn("playwright test -c playwright.nightly.config.ts", self.t)

    def test_two_runs_never_overlap(self):
        self.assertRegex(self.t, r"concurrency:\s*\n\s*group: nightly\s*\n\s*cancel-in-progress: false")

    def test_fails_loudly_when_a_secret_is_empty(self):
        """Every spec skips itself when the two values are empty. Without this step a missing or renamed secret would run zero tests and show green forever."""
        self.assertRegex(self.t, r"(?s)- name: Fail loudly if a secret is empty.*?\[ -n \"\$SUPABASE_GOSERVE_DEV_URL\" \]")
        self.assertIn('[ -n "$SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY" ]', self.t)
        self.assertLess(self.t.index("Fail loudly if a secret is empty"), self.t.index("Run the nightly specs"), "the check comes before the run")
        self.assertNotRegex(self.t, r"echo[^\n]*\$SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY", "a secret is never printed")

    def test_fails_when_fewer_than_three_tests_ran(self):
        self.assertIn("test-results/nightly-run.json", self.t)
        self.assertRegex(self.t, r"- name: Fail if fewer than three tests ran")
        self.assertRegex(self.t, r"expected\s*<\s*3|expected >= 3|ran < 3")


if __name__ == "__main__":
    unittest.main()
