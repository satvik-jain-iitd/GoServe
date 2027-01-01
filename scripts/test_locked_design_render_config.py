"""Story #2052: the render settings of the locked-design gate (app/playwright.locked.config.ts)."""
import re
import unittest
from pathlib import Path

CONFIG = Path(__file__).resolve().parent.parent / "app/playwright.locked.config.ts"
FLAG = "--font-render-hinting=none"


class LockedDesignRenderConfigTests(unittest.TestCase):
    def setUp(self):
        self.code = "\n".join(l for l in CONFIG.read_text().splitlines() if not l.lstrip().startswith("//"))
        self.chromium = re.search(r'\{ name: "chromium".*', self.code).group(0)
        self.webkit = re.search(r'\{ name: "webkit".*', self.code).group(0)

    def test_chromium_always_runs_with_font_hinting_off(self):
        self.assertIn("...chrome", self.chromium)
        self.assertRegex(self.code, r'const chrome = \{ launchOptions: \{ args: \["%s"\]' % FLAG)
        self.assertNotIn("LOCKED_FONT_HINTING", self.code)

    def test_webkit_and_the_shared_settings_do_not_get_the_flag(self):
        self.assertNotIn("chrome", self.webkit)
        self.assertNotIn("launchOptions", self.webkit)
        self.assertEqual(self.code.count(FLAG), 1)
        self.assertNotIn("launchOptions", re.search(r"const use = .*", self.code).group(0))

    def test_no_other_playwright_config_gets_the_flag(self):
        others = [p for p in CONFIG.parent.glob("playwright*.config.ts") if p != CONFIG]
        self.assertTrue(others)
        for p in others:
            self.assertNotIn("font-render-hinting", p.read_text(), p.name)


if __name__ == "__main__":
    unittest.main()
