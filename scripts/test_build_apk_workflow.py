"""Story #251: shape checks on .github/workflows/build-apk.yml. Run: python3 scripts/test_build_apk_workflow.py"""
import re, unittest
from pathlib import Path

W = Path(__file__).resolve().parent.parent / ".github/workflows/build-apk.yml"


class Workflow(unittest.TestCase):
    def setUp(self):
        self.t = W.read_text()

    def test_runs_on_a_published_release_and_by_hand(self):
        self.assertRegex(self.t, r"release:\s*\n\s*types:\s*\[published\]")
        self.assertIn("workflow_dispatch:", self.t)

    def test_the_keystore_comes_from_secrets_only(self):
        for s in ["ANDROID_KEYSTORE_B64", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_PASSWORD"]:
            self.assertIn("${{ secrets.%s }}" % s, self.t)
        self.assertNotRegex(self.t, r"(?i)(password|keystore_b64)\s*[:=]\s*['\"]?[A-Za-z0-9+/=]{8,}['\"]?\s*$", "a literal secret in the file")
        self.assertNotIn("set -x", self.t)

    def test_the_version_comes_from_the_tag(self):
        self.assertIn("scripts/apk_version.py", self.t)
        self.assertIn("github.event.release.tag_name", self.t)

    def test_the_release_carries_the_apk_and_the_qr(self):
        self.assertIn("goserve-${VERSION}.apk", self.t)
        self.assertIn("goserve-qr.png", self.t)
        self.assertIn("gh release upload", self.t)

    def test_the_keystore_file_is_removed_and_permissions_are_minimal(self):
        self.assertRegex(self.t, r"rm -f .*\.jks")
        self.assertRegex(self.t, r"permissions:\s*\n\s*contents:\s*write")

    # The shell has four flavors (customer, kitchen, rider, admin): a release is the customer app only, and its files carry the flavor name.
    def test_only_the_customer_flavor_is_built_and_its_own_files_are_taken(self):
        self.assertIn("app/build/outputs/apk/customer/release/app-customer-release.apk", self.t)
        self.assertNotRegex(self.t, r"\b(assemble|bundle)(Release|Kitchen|Rider|Admin)")

    # Story 1846 (30 Nov 2026): the project in ops/android/customer is committed and carries our own code (the FCM bridge, the notification card, LauncherActivity).
    # "bubblewrap update" regenerates the project from twa-manifest.json and can overwrite it, so the release is built with gradlew on the committed project.
    def test_the_release_is_built_with_gradlew_on_the_committed_project_never_bubblewrap(self):
        self.assertNotRegex(self.t, r"(?i)bubblewrap\s+(update|build|init)")
        self.assertNotIn("@bubblewrap/cli", self.t)
        self.assertRegex(self.t, r"\./gradlew [^\n]*assembleCustomerRelease[^\n]*bundleCustomerRelease")
        self.assertIn("working-directory: ops/android/customer", self.t)

    def test_gradle_gets_the_version_and_the_keystore_from_the_workflow(self):
        self.assertRegex(self.t, r"-PgsVersionCode=")
        self.assertRegex(self.t, r"-PgsVersionName=")
        for e in ["GS_KEYSTORE:", "GS_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}", "GS_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}"]:
            self.assertIn(e, self.t)
        g = (W.parent.parent.parent / "ops/android/customer/app/build.gradle").read_text()
        self.assertIn('findProperty("gsVersionCode")', g)
        self.assertIn('System.getenv("GS_KEYSTORE")', g)
        self.assertRegex(g, r"signingConfig\s+signingConfigs\.release")

    def test_the_sdk_licences_and_build_tools_are_ready_before_gradle(self):
        self.assertRegex(self.t, r'sdkmanager"? --licenses')
        self.assertRegex(self.t, r'sdkmanager[^\n]*"build-tools;36\.1\.0"')
        self.assertLess(self.t.index("--licenses"), self.t.index("./gradlew"))

    # Story #254: the bundle goes to the Play internal testing track. Never to production.
    def test_the_bundle_is_attached_and_sent_to_the_internal_track_only(self):
        self.assertIn("goserve-${VERSION}.aab", self.t)
        self.assertIn("app/build/outputs/bundle/customerRelease/app-customer-release.aab", self.t)
        # The action receives the Play key, so it is pinned to the commit of v1.1.5, not to a tag that can move.
        self.assertRegex(self.t, r"uses: r0adkll/upload-google-play@e738b9dd8f2476ea806d921b64aacd24f34515a5 # v1\.1\.5")
        self.assertRegex(self.t, r"tracks: internal\s*\n")
        self.assertIn("packageName: in.goserve.customer", self.t)
        self.assertNotRegex(self.t, r"tracks:\s*(production|beta|alpha)")
        self.assertNotRegex(self.t, r"tracks:[^\n]*,")

    def test_the_play_key_comes_from_a_secret_and_a_missing_key_skips_the_upload(self):
        self.assertIn("${{ secrets.PLAY_SERVICE_ACCOUNT_JSON }}", self.t)
        self.assertIn("serviceAccountJsonPlainText: ${{ secrets.PLAY_SERVICE_ACCOUNT_JSON }}", self.t)
        self.assertRegex(self.t, r"steps\.play\.outputs\.ready == 'true'")   # without the secret the APK still builds and attaches
        self.assertLess(self.t.index("gh release upload"), self.t.index("upload-google-play"))   # the GitHub release never waits on Play

    def test_no_keystore_can_be_committed(self):
        g = (W.parent.parent.parent / ".gitignore").read_text()
        self.assertIn("ops/android/**/*.jks", g)
        self.assertIn("ops/android/**/*.keystore", g)


class DevWorkflowSdkLicenseTests(unittest.TestCase):
    """Regression tests for the SDK license acceptance step in .github/workflows/build-apk-dev.yml."""

    DEV_W = W.parent / "build-apk-dev.yml"

    @classmethod
    def _extract_sdk_step(cls) -> str:
        lines = cls.DEV_W.read_text().splitlines()
        in_step = False
        in_run = False
        run_indent = None
        body = []
        for line in lines:
            if not in_step:
                if line.strip() == "- name: Install Android SDK 36 components":
                    in_step = True
                continue
            if not in_run:
                if line.strip() == "run: |":
                    in_run = True
                continue
            if not line.strip():
                body.append("")
                continue
            indent = len(line) - len(line.lstrip(" "))
            if run_indent is None:
                run_indent = indent
            if indent < run_indent:
                break
            body.append(line[run_indent:])
        assert body, "Install Android SDK 36 components run block not found"
        return "\n".join(body)

    def _run_sdk_step(self, sdk_script: str):
        import stat, subprocess, tempfile

        script = self._extract_sdk_step()
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            tmp_dir = tmp_path / "tmp"
            tmp_dir.mkdir()

            sdk_dir = tmp_path / "sdk" / "cmdline-tools" / "latest" / "bin"
            sdk_dir.mkdir(parents=True)
            sdk_bin = sdk_dir / "sdkmanager"
            sdk_bin.write_text("#!/usr/bin/env bash\n" + sdk_script + "\n")
            sdk_bin.chmod(sdk_bin.stat().st_mode | stat.S_IEXEC)

            marker = tmp_path / "install_called"
            stdin_capture = tmp_path / "stdin_captured"
            env = {
                "PATH": "/usr/bin:/bin",
                "TMPDIR": str(tmp_dir),
                "ANDROID_HOME": str(tmp_path / "sdk"),
                "INSTALL_MARKER": str(marker),
                "STDIN_CAPTURE": str(stdin_capture),
            }
            proc = subprocess.run(["bash", "-c", script], env=env, capture_output=True, text=True)
            captured = stdin_capture.read_text() if stdin_capture.exists() else ""
            leftovers = list(tmp_dir.iterdir())
            return proc, marker.exists(), captured, leftovers

    def test_uses_bounded_input_without_yes_pipestatus_or_or_true(self):
        script = self._extract_sdk_step()
        self.assertNotIn("yes ", script)
        self.assertNotIn("PIPESTATUS", script)
        self.assertNotIn("|| true", script)
        self.assertIn("256", script)

    def test_succeeds_with_256_affirmative_lines_and_cleans_up_tempfile(self):
        proc, installed, captured, leftovers = self._run_sdk_step(
            'if [ "$1" = "--licenses" ]; then cat > "$STDIN_CAPTURE"; exit 0; fi\ntouch "$INSTALL_MARKER"\nexit 0',
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertTrue(installed)
        self.assertEqual(captured.splitlines(), ["y"] * 256)
        self.assertEqual(leftovers, [])

    def test_propagates_sdkmanager_failure_skips_install_and_cleans_up_tempfile(self):
        proc, installed, captured, leftovers = self._run_sdk_step(
            'if [ "$1" = "--licenses" ]; then cat > "$STDIN_CAPTURE"; exit 7; fi\ntouch "$INSTALL_MARKER"\nexit 0',
        )
        self.assertEqual(proc.returncode, 7, f"stdout={proc.stdout!r} stderr={proc.stderr!r}")
        self.assertFalse(installed)
        self.assertEqual(captured.splitlines(), ["y"] * 256)
        self.assertEqual(leftovers, [])


if __name__ == "__main__":
    unittest.main()
