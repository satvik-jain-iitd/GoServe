"""Story 2052: temporary diagnostics. They must select exact tests, never hide a failure, and touch only a throwaway copy."""
import json, os, shutil, subprocess, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RUN = ROOT / "app/tests/diag-2052/run.mjs"
FLOW = ROOT / ".github/workflows/diag-2052.yml"
SPECS = ["you", "place", "bill", "menu", "admin", "addresses", "other-moments"]


def node(*args, env=None):
    return subprocess.run(["node", str(RUN), *args], capture_output=True, text=True, env={**os.environ, **(env or {})})


def report(*results, errors=()):
    specs = [{"title": f"t{i}", "tests": [{"results": [r]}]} for i, r in enumerate(results)]
    return {"errors": list(errors), "suites": [{"title": "f", "specs": specs}]}


class Diag2052(unittest.TestCase):
    def test_injects_each_spec_once_in_a_copy(self):
        with tempfile.TemporaryDirectory() as d:
            shutil.copytree(ROOT / "app/tests/e2e/locked", Path(d) / "tests/e2e/locked", ignore=shutil.ignore_patterns("refs"))
            r = node("generate", d, env={"DIAG_COPY": "1"})
            self.assertEqual(r.returncode, 0, r.stderr)
            for s in SPECS:
                self.assertEqual((Path(d) / f"tests/e2e/locked/{s}.spec.ts").read_text().count("diag-2052/hooks"), 1, s)
            self.assertIn("diagSample(page, line, await strength())", (Path(d) / "tests/e2e/locked/other-moments.spec.ts").read_text())
            self.assertNotEqual(node("generate", d, env={"DIAG_COPY": "1"}).returncode, 0, "a second injection must fail")

    def test_refuses_to_rewrite_a_working_tree(self):
        self.assertNotEqual(node("generate", str(ROOT / "app"), env={"DIAG_COPY": "", "CI": ""}).returncode, 0)

    def classify(self, data, expected):
        with tempfile.NamedTemporaryFile("w", suffix=".json") as f:
            json.dump(data, f)
            f.flush()
            return node("classify", f.name, str(expected)).returncode

    def test_assertion_failures_are_evidence_and_infrastructure_errors_are_not(self):
        ok, bad = {"status": "passed"}, {"status": "failed", "errors": [{"message": "Error: expect(received).toEqual(expected)"}]}
        self.assertEqual(self.classify(report(ok, bad), 2), 0)
        self.assertNotEqual(self.classify(report(ok, bad), 3), 0, "wrong count")
        self.assertNotEqual(self.classify(report({"status": "timedOut"}), 1), 0)
        self.assertNotEqual(self.classify(report({"status": "failed", "errors": [{"message": "browser has been closed"}]}), 1), 0)
        self.assertNotEqual(self.classify(report(ok, errors=[{"message": "build failed"}]), 1), 0)

    def test_workflow_is_bounded(self):
        text = FLOW.read_text()
        for need in ["branches: [diagnostic/2052-remaining]", "paths: [.github/workflows/diag-2052.yml]", "timeout-minutes: 15", "retention-days: 7", "if: always()", "contents: read", "persist-credentials: false", "mcr.microsoft.com/playwright:v1.64.0-noble"]:
            self.assertIn(need, text)
        for never in ["|| true", "continue-on-error", "secrets.", "pull_request", "workflow_dispatch"]:
            self.assertNotIn(never, text)


if __name__ == "__main__":
    unittest.main()
