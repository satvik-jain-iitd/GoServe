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


LOCKED = Path(__file__).resolve().parent.parent / "app/tests/e2e/locked/locked.ts"


class LockedFontProbeTests(unittest.TestCase):
    """Story #2052 (GS-WEB-018I): the font probe in locked.ts is diagnostic-only and must not move the baseline."""

    def setUp(self):
        self.src = LOCKED.read_text()
        self.wf = W.read_text()

    def test_normal_path_keeps_fonts_ready_wait_and_mandatory_compare(self):
        self.assertIn("await page.evaluate(() => document.fonts.ready);", self.src)
        self.assertIn("const got = ", self.src)
        self.assertIn("compare(want, got, o)", self.src)

    def test_baseline_measurement_precedes_any_explicit_font_load(self):
        baseline = self.src.index("const got = ")
        self.assertIn("document.fonts.load(", self.src)
        self.assertLess(baseline, self.src.index("document.fonts.load("))

    def test_explicit_load_targets_exact_text_and_weight(self):
        self.assertIn("document.fonts.load('600 15px \"Anek Latin\"', \"Rent for a month\")", self.src)

    def test_probe_is_gated_by_font_diag_flag_and_runs_after_baseline_write(self):
        self.assertIn('process.env.LOCKED_FONT_DIAG === "1"', self.src)
        gate = self.src.index("if (diag)")
        self.assertLess(gate, self.src.index("document.fonts.load("))
        self.assertLess(self.src.index("const got = "), gate)

    def test_probe_records_state_geometry_stages_and_resource_timing(self):
        for key in ("faces", "perChar", '"afterFontLoad"', '"afterTwoRaf"', "resourceTiming",
                    "platformFonts", "browserVersion", "requestAnimationFrame"):
            self.assertIn(key, self.src, f"probe missing: {key}")

    def test_workflow_records_font_environment_and_sets_diag_flag(self):
        self.assertIn("fc-match", self.wf)
        self.assertIn("/etc/os-release", self.wf)
        self.assertIn('LOCKED_FONT_DIAG: "1"', self.wf)


if __name__ == "__main__":
    unittest.main()
