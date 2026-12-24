# Story #41, S1 and S2: dev deploy runs for app/ only. Run: python3 -m unittest scripts/test_deploy_dev.py
import os, re, unittest

WF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".github", "workflows", "deploy-dev.yml")


class DeployDev(unittest.TestCase):
    def setUp(self):
        self.text = open(WF).read()

    def test_s1_push_to_dev_deploys_to_vercel(self):   # story #797: the pre-prod branch is called dev again (it was staging from 28 to 30 Oct)
        self.assertRegex(self.text, r"branches: \[dev\]")
        self.assertNotRegex(self.text, r"branches: \[staging\]")
        for s in ("VERCEL_TOKEN", "VERCEL_ORG_ID", "VERCEL_PROJECT_ID"):
            self.assertIn(f"secrets.{s}", self.text)
        self.assertRegex(self.text, r"vercel(@\S+)? deploy --prebuilt --prod")

    def test_the_dev_build_gets_its_public_keys_from_secrets(self):
        # Story #48: the app reads these at build time. They are public by design (ADR-009), but kept in secrets so dev and prod can differ.
        self.assertNotIn("DEMO_TOKEN", self.text)   # 24 Dec 2026: no webhook token in a page any more
        for k in ("VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"):
            self.assertIn(f"{k}: ${{{{ secrets.{k} }}}}", self.text)

    def test_any_path_such_as_health_serves_the_app(self):
        # Story #54: /health must open on a fresh visit, so unknown paths fall back to index.html after the files.
        self.assertIn('"routes":[{"handle":"filesystem"},{"src":"/(.*)","dest":"/index.html"}]', self.text)

    def test_s2_site_changes_never_trigger_it(self):
        m = re.search(r"paths:\n((?:\s+- .*\n)+)", self.text)
        self.assertIsNotNone(m, "deploy must have a paths filter")
        paths = m.group(1)
        self.assertIn("app/**", paths)
        self.assertIn("design/tokens.json", paths)  # the app build imports it
        self.assertRegex(self.text, r"vercel@\d+\.\d+\.\d+ deploy")  # exact version pinned (#944)
        self.assertNotIn("site/", paths)


if __name__ == "__main__":
    unittest.main()
