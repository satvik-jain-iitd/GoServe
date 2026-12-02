# Story #1920: a failing CI e2e test must leave its trace in the artifact, so a flake is read, not guessed.
# Run: python3 -m unittest scripts/test_playwright_trace.py
import os, unittest

CFG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "playwright.config.ts")


class Trace(unittest.TestCase):
    def test_the_config_keeps_a_trace_when_a_test_fails(self):
        self.assertIn('trace: "retain-on-failure"', open(CFG).read())


if __name__ == "__main__":
    unittest.main()
