# What a page of ours may load (#944; enforced since 24 Dec 2026). The build writes the file dist/_headers from what it really has (app/vite.config.ts, tested in app/tests/unit/headers.test.ts);
# here: nobody puts a hand-made file back, which would win over the built one. Run: python3 -m unittest scripts/test_headers.py
import os, unittest

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app")


class Headers(unittest.TestCase):
    def test_the_build_writes_them(self):
        self.assertFalse(os.path.exists(os.path.join(APP, "public", "_headers")), "a hand-made app/public/_headers would replace the built one")
        t = open(os.path.join(APP, "vite.config.ts")).read()
        self.assertIn("Content-Security-Policy: ${pagePolicy(", t)
        self.assertNotIn("Report-Only", t)


if __name__ == "__main__":
    unittest.main()
