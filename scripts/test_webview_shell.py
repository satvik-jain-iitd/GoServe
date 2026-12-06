# Epic 1986, W1 (ADR-029): the customer app is a plain Android WebView around the web app. The WebView is set up the safe way, and the look does not move:
# no JavaScript interface object, no file or content access, no mixed content, the phone's dark mode does not repaint the page, the text size is fixed like the
# Chrome shell's, and the page knows it is in the app by its user agent mark. Run: python3 -m unittest scripts/test_webview_shell.py
import os, re, unittest

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ops", "android", "customer", "app", "src", "main")
ACT = os.path.join(SRC, "java", "in", "goserve", "customer", "LauncherActivity.java")


class WebViewShell(unittest.TestCase):
    def setUp(self):
        self.text = open(ACT).read()

    def test_it_is_a_webview_not_a_chrome_hand_off(self):
        self.assertIn("new WebView(", self.text)
        self.assertNotIn("androidbrowserhelper", self.text)

    def test_the_webview_is_locked_down(self):
        for line in ("setAllowFileAccess(false)", "setAllowContentAccess(false)", "MIXED_CONTENT_NEVER_ALLOW", "setJavaScriptEnabled(true)", "setDomStorageEnabled(true)"):
            self.assertIn(line, self.text)
        for path, _, files in os.walk(os.path.join(SRC, "java")):
            for f in files:
                self.assertNotIn("addJavascriptInterface", open(os.path.join(path, f)).read(), f)

    def test_the_look_does_not_move(self):
        self.assertIn("setTextZoom(100)", self.text)
        self.assertRegex(self.text, r"setAlgorithmicDarkeningAllowed\(.*false\)|FORCE_DARK_OFF")

    def test_the_page_knows_it_is_in_the_app(self):
        self.assertRegex(self.text, r'GoServeApp/')

    def test_only_our_site_loads_inside(self):
        self.assertIn("ShellRules.inside(", self.text)

    def test_no_chrome_shell_part_is_left(self):
        # goserve-qa on W1: the dead TWA parts go. The helper library also brought the location and internet asks, so the manifest names them itself.
        gradle = open(os.path.join(SRC, "..", "..", "build.gradle")).read()
        man = open(os.path.join(SRC, "AndroidManifest.xml")).read()
        # The helper library line itself stays until the owner says yes to the downloads that replace its versions (see build.gradle).
        self.assertNotIn("assetStatements", gradle)
        for word in ("androidbrowserhelper", "asset_statements", "DelegationService", "customtabs"):
            self.assertNotIn(word, man)
        self.assertFalse(os.path.exists(os.path.join(SRC, "java", "in", "goserve", "customer", "DelegationService.java")))
        for perm in ("INTERNET", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS"):
            self.assertIn(f'android.permission.{perm}"', man)

    def test_a_reinstall_does_not_bring_back_the_last_login(self):
        # Story 1996: given a phone that had the app, when it is reinstalled, then Android's backup does not restore the WebView's storage (the login,
        # the draft). Nothing in the app needs the backup: the login and the addresses live on the server.
        man = open(os.path.join(SRC, "AndroidManifest.xml")).read()
        self.assertIn('android:allowBackup="false"', man)


if __name__ == "__main__":
    unittest.main()
