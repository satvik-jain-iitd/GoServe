"""Story #2052: regression tests for .github/workflows/locked-design-diagnostic-2052.yml."""
import re
import unittest
from pathlib import Path

W = Path(__file__).resolve().parent.parent / ".github/workflows/locked-design-diagnostic-2052.yml"


class LockedDesignDiagnosticWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.t = W.read_text()

    def test_triggers_only_on_story_2052_feature_branch(self):
        self.assertIn("branches:\n      - feat/2052-locked-design-rendering-repair", self.t)
        self.assertNotIn("pull_request:", self.t)
        self.assertNotIn("workflow_dispatch:", self.t)
        self.assertNotRegex(self.t, r"branches:.*(main|dev|build/locked-design)")

    def test_read_only_permissions_and_disabled_checkout_credentials(self):
        self.assertRegex(self.t, r"permissions:\s*\n\s*contents:\s*read")
        self.assertNotIn("contents: write", self.t)
        self.assertIn("persist-credentials: false", self.t)

    def test_pinned_actions_and_playwright_container(self):
        uses = re.findall(r"uses:\s*(\S+)", self.t)
        self.assertGreaterEqual(len(uses), 3)
        for u in uses:
            self.assertRegex(u, r"@[0-9a-f]{40}$", f"unpinned action: {u}")
        self.assertIn("image: mcr.microsoft.com/playwright:v1.64.0-noble", self.t)
        self.assertIn("options: --ipc=host", self.t)

    def test_bounded_timeout_and_no_secrets_or_deploy(self):
        m = re.search(r"timeout-minutes:\s*(\d+)", self.t)
        self.assertIsNotNone(m)
        self.assertLessEqual(int(m.group(1)), 15)
        self.assertNotIn("secrets.", self.t)
        code = "\n".join(line for line in self.t.splitlines() if not line.lstrip().startswith("#"))
        self.assertNotIn("deploy", code.lower())

    def test_targets_admin_place_test_and_does_not_mask_failure(self):
        self.assertIn("tests/e2e/locked/admin.spec.ts", self.t)
        self.assertIn("--grep 'ai-a-place-d$'", self.t)
        self.assertIn("npm ci --ignore-scripts", self.t)
        self.assertNotIn("continue-on-error: true", self.t)
        self.assertNotRegex(self.t, r"playwright test[^\n]*\|\|\s*true")

    def test_pipefail_step_uses_explicit_bash_shell(self):
        idx = self.t.index("- name: Record font asset hashes and environment")
        next_idx = self.t.index("- name: Install dependencies")
        block = self.t[idx:next_idx]
        self.assertIn("set -euo pipefail", block)
        self.assertIn("shell: bash", block)
        self.assertNotIn("no public/fonts", block)

    def test_enforces_exact_test_selection_and_font_diag_env(self):
        self.assertIn("LOCKED_FONT_DIAG: \"1\"", self.t)
        self.assertIn('if [ "$COUNT" -ne 1 ]', self.t)


if __name__ == "__main__":
    unittest.main()
