"""Story #2089: shape checks on the staff app workflows. Run: python3 scripts/test_build_apk_staff_workflow.py"""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / ".github/workflows"


class Release(unittest.TestCase):
    def setUp(self):
        self.t = (ROOT / "build-apk-staff.yml").read_text()

    def test_it_builds_the_three_signed_staff_apks_and_attaches_them(self):
        self.assertRegex(self.t, r"release:\s*\n\s*types:\s*\[published\]")
        for f in ["Kitchen", "Rider", "Admin"]:
            self.assertIn(f"assemble{f}Release", self.t)
        self.assertIn('gh release upload "$TAG"', self.t)
        for s in ["ANDROID_KEYSTORE_B64", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_PASSWORD"]:
            self.assertIn("${{ secrets.%s }}" % s, self.t)
        self.assertRegex(self.t, r"rm -f .*\.jks")

    def test_it_passes_the_prod_database_values_and_stops_when_one_is_empty(self):
        self.assertIn("${{ secrets.PROD_VITE_SUPABASE_URL }}", self.t)
        self.assertIn("${{ secrets.PROD_VITE_SUPABASE_ANON_KEY }}", self.t)
        self.assertIn('test -n "$SUPABASE_URL" && test -n "$SUPABASE_ANON"', self.t)
        self.assertIn('-PgsSupabaseUrl="$SUPABASE_URL"', self.t)
        self.assertIn('-PgsSupabaseAnon="$SUPABASE_ANON"', self.t)

    def test_it_never_sends_anything_to_play_or_builds_the_customer_app(self):
        self.assertNotIn("upload-google-play", self.t)
        self.assertNotIn("assembleCustomer", self.t)


class Check(unittest.TestCase):
    def test_a_pull_request_compiles_all_four_apps_and_runs_the_android_tests(self):
        t = (ROOT / "android.yml").read_text()
        self.assertIn("pull_request:", t)
        self.assertIn("gradlew --no-daemon test assembleDebug assembleRelease", t)
        self.assertIn("assembleDebug", t)
        self.assertNotIn("secrets.ANDROID", t)


if __name__ == "__main__":
    unittest.main()
