"""screens.sh --check runs the locked-design suite and CI calls it. Run: python3 scripts/test_screens_sh.py"""
import os, subprocess, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run(args, code=0):
    """Run screens.sh with a stand-in npx that notes its arguments and exits with `code`."""
    with tempfile.TemporaryDirectory() as d:
        npx = Path(d) / "npx"
        npx.write_text(f'#!/bin/sh\necho "$@" >> "{d}/calls"\nexit {code}\n')
        npx.chmod(0o755)
        env = {**os.environ, "PATH": f"{d}:{os.environ['PATH']}", "SCREENS_OUT": f"{d}/out"}
        r = subprocess.run(["bash", str(ROOT / "scripts/screens.sh"), *args], env=env, capture_output=True, text=True)
        calls = (Path(d) / "calls")
        return r.returncode, calls.read_text().splitlines() if calls.exists() else []


class ScreensSh(unittest.TestCase):
    def test_check_runs_the_locked_suite_once(self):
        self.assertEqual(run(["--check"]), (0, ["playwright test -c playwright.locked.config.ts"]))

    def test_check_fails_when_the_suite_fails(self):
        self.assertEqual(run(["--check"], code=3)[0], 3)

    def test_no_argument_still_draws_the_screens(self):
        self.assertEqual(run([]), (0, ["playwright test tests/e2e/screens.spec.ts --project=chromium"]))

    def test_an_unknown_argument_fails_and_runs_nothing(self):
        for args in (["--chek"], ["--check", "x"]):
            code, calls = run(args)
            self.assertNotEqual(code, 0, args)
            self.assertEqual(calls, [], args)

    def test_ci_calls_the_check_and_not_the_suite_again(self):
        ci = (ROOT / ".github/workflows/ci.yml").read_text()
        self.assertEqual(ci.count("screens.sh --check"), 1)
        self.assertNotIn("playwright.locked.config.ts", ci)


if __name__ == "__main__":
    unittest.main()
