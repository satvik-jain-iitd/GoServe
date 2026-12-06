# Issue #1975, item 3 (owner, 6 Dec 2026): the accepted screen pictures are made on Linux, so `scripts/screens.sh --check` on a Mac was red on every
# run (45 screens) and red was ignored. Off Linux, --check now says so in one line and exits 0 without comparing; on Linux nothing changes; --update
# and the plain render stay as they were. A fake `uname` and a fake `npx` on PATH stand in for the machine and the runner.
# Run: python3 -m unittest scripts/test_screens_sh.py
import os, subprocess, tempfile, unittest

SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screens.sh")


def run(os_name, arg):
    with tempfile.TemporaryDirectory() as d:
        log = os.path.join(d, "npx.log")
        for name, body in (("uname", f"echo {os_name}"), ("npx", f'echo "$@" >> {log}')):
            p = os.path.join(d, name)
            open(p, "w").write(f"#!/bin/sh\n{body}\n")
            os.chmod(p, 0o755)
        env = dict(os.environ, PATH=d + os.pathsep + os.environ["PATH"], SCREENS_OUT=d)
        r = subprocess.run(["bash", SCRIPT, arg], capture_output=True, text=True, env=env)
        called = open(log).read() if os.path.exists(log) else ""
        return r.returncode, r.stdout + r.stderr, called


class ScreensSh(unittest.TestCase):
    def test_check_off_linux_says_why_and_compares_nothing(self):
        code, out, called = run("Darwin", "--check")
        self.assertEqual(code, 0, out)
        self.assertEqual(called, "")
        self.assertIn("made on Linux", out)

    def test_check_on_linux_still_compares(self):
        code, out, called = run("Linux", "--check")
        self.assertEqual(code, 0, out)
        self.assertIn("tests/e2e/screens.spec.ts --project=chromium", called)
        self.assertNotIn("--update-snapshots", called)

    def test_update_off_linux_is_unchanged(self):
        code, out, called = run("Darwin", "--update")
        self.assertIn("--update-snapshots", called)


if __name__ == "__main__":
    unittest.main()
