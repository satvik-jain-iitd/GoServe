# Story 1846: the one allowed secret-scan finding. .gitleaks.toml lets exactly one file through for exactly one rule: the public Firebase client key
# in ops/android/customer/app/google-services.json (rule gcp-api-key). Owner's yes, 30 Nov 2026. This test fails if the allowlist widens.
import json, os, shutil, subprocess, tempfile, tomllib, unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
CFG = os.path.join(ROOT, ".gitleaks.toml")
FILE = "ops/android/customer/app/google-services.json"
KEY = "AIza" + "SyDq7Xk2mPz9LrT4vWb8NcY1hJf6GsE3uOa"   # shaped like a Google API key; made up here, not a real key


class Allowlist(unittest.TestCase):
    def setUp(self):
        with open(CFG, "rb") as f:
            self.c = tomllib.load(f)

    def test_it_keeps_the_default_rules(self):
        self.assertEqual(self.c.get("extend"), {"useDefault": True})

    def test_exactly_one_allowlist_for_one_file_and_one_rule(self):
        self.assertEqual(set(self.c) - {"title", "extend", "allowlists"}, set(), "no other top-level setting, no [allowlist], no [[rules]]")
        a = self.c["allowlists"]
        self.assertEqual(len(a), 1)
        self.assertEqual(a[0]["paths"], ["^" + FILE.replace(".", r"\.") + "$"])
        self.assertEqual(a[0]["targetRules"], ["gcp-api-key", "generic-api-key"])   # the same key trips both rules
        self.assertEqual(set(a[0]) - {"description", "paths", "targetRules"}, set(), "no regexes, commits, stopwords or condition")

    @unittest.skipUnless(shutil.which("gitleaks"), "gitleaks is not installed")
    def test_the_scanner_lets_that_file_through_and_nothing_else(self):
        def findings(rel):
            with tempfile.TemporaryDirectory() as d:
                os.makedirs(os.path.dirname(os.path.join(d, rel)), exist_ok=True)
                with open(os.path.join(d, rel), "w") as f:
                    json.dump({"client": [{"api_key": [{"current_key": KEY}]}]}, f, indent=2)
                shutil.copy(CFG, os.path.join(d, ".gitleaks.toml"))
                r = subprocess.run(["gitleaks", "dir", d, "--config", os.path.join(d, ".gitleaks.toml"), "--no-banner", "--no-color", "--redact"], capture_output=True, text=True)
                return r.returncode   # 0: no finding, 1: a finding
                self.assertEqual(findings(FILE), 0)
        self.assertEqual(findings("ops/android/customer/app/other.json"), 1, "the same key in another file is still found")
        self.assertEqual(findings("app/google-services.json"), 1, "the same name in another folder is still found")


if __name__ == "__main__":
    unittest.main()
