# Story 1846: the Android customer app must let the person answer the notification dialog BEFORE Chrome opens.
# Cause (emulator, 30 Nov 2026): LauncherActivity asked in onCreate while the base class launched the TWA in the same moment; Chrome covered the dialog 0.26 s later.
# This is a source check, a guard against the old order coming back. The real proof is the emulator run (dialog on screen, then a GoServe notification).
import os, re, unittest

SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ops", "android", "customer", "app", "src", "main", "java", "in", "goserve", "customer", "LauncherActivity.java")).read()
CODE = re.sub(r"//[^\n]*|/\*.*?\*/", "", SRC, flags=re.S)


def body(name):
    m = re.search(r"\b" + name + r"\s*\([^)]*\)\s*\{", CODE)
    assert m, f"{name} is missing"
    depth, i = 1, m.end()
    while depth:
        depth += {"{": 1, "}": -1}.get(CODE[i], 0)
        i += 1
    return CODE[m.end():i - 1]


class LauncherAsksFirst(unittest.TestCase):
    def test_the_launch_is_held_while_the_dialog_can_still_be_asked(self):
        self.assertIn("shouldLaunchImmediately", CODE)
        self.assertRegex(body("shouldLaunchImmediately"), r"return\s+!")   # holds the launch when the dialog is due

    def test_the_answer_launches_chrome_allowed_or_not(self):
        b = body("onRequestPermissionsResult")
        self.assertIn("launchTwa()", b)
        self.assertNotRegex(b, r"if\s*\([^)]*GRANTED[^)]*\)\s*\{?\s*launchTwa")   # no: a "no" must still open the app

    def test_it_asks_once_per_install_and_remembers(self):
        self.assertIn("POST_NOTIFICATIONS", CODE)
        self.assertRegex(CODE, r"notif_asked")

    def test_onCreate_does_not_launch_the_app_by_itself(self):
        self.assertNotIn("launchTwa()", body("onCreate"))


if __name__ == "__main__":
    unittest.main()
