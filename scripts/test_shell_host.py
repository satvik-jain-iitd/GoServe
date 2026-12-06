# Story #1997: a debug build of the customer shell can open the dev site. The host comes from a build setting (-PgsHost=...), never from a hand edit,
# and without it every build opens the prod site as before. Run: python3 -m unittest scripts/test_shell_host.py
import os, re, unittest

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ops", "android", "customer", "app")
GRADLE = os.path.join(APP, "build.gradle")


class ShellHost(unittest.TestCase):
    def setUp(self):
        self.text = open(GRADLE).read()

    def test_the_host_is_a_build_setting_with_prod_as_default(self):
        self.assertIn("hostName: project.findProperty('gsHost') ?: 'goserve-app.pages.dev'", self.text)

    def test_every_url_of_the_site_follows_the_host(self):
        self.assertEqual(re.findall(r"https://goserve-app\.pages\.dev", self.text), [])

    def test_no_source_file_of_the_shell_names_the_prod_site(self):
        # The trust line (assetStatements) and the alert taps came from strings.xml and OrderNotificationHelper.java, so a dev build still pointed at prod.
        hits = []
        for d, _, files in os.walk(os.path.join(APP, "src", "main")):
            hits += [f for f in files if "goserve-app.pages.dev" in open(os.path.join(d, f), errors="ignore").read()]
        self.assertEqual(hits, [])


if __name__ == "__main__":
    unittest.main()
