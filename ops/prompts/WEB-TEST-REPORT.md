# Web test report
Date and time: 2026-12-26 02:00:19 +05:30
Commit tested: 4ca8530a
Computer: macOS (Darwin 25.5.0 arm64), Node v25.8.0, Docker no

## Summary table
| Step | What | Result | Passed | Failed | Shaky | Not run |
|---|---|---|---|---|---|---|
| 1a | `npx tsc --noEmit -p .` | FAILED | 0 | 1 | 0 | 0 |
| 1b | `npx vitest run` | PASSED | 2874 (450 files) | 0 | 0 | 2 skipped |
| 1c | `python3 scripts/test_privacy_page.py` | PASSED | 7 | 0 | 0 | 0 |
| 2 | `npx playwright test -c playwright.locked.config.ts` | FAILED | 0 | 0 | 0 | 733 (webServer failed to start) |
| 3 | `npx playwright test --project=chromium --workers=2` | FAILED | 0 | 0 | 0 | all (webServer failed to start) |
| 4 | `npx playwright test --project=webkit --workers=2` | FAILED | 0 | 0 | 0 | all (webServer failed to start) |
| 5 | `scripts/suite.sh all` | NOT RUN | 0 | 0 | 0 | all (Docker not running) |
| 6 | Manual preview (`npm run build` + `vite preview`) | NOT RUN | 0 | 0 | 0 | all (`npm run build` failed) |

## Step 1: Small, fast tests

### `npx tsc --noEmit -p .`
- Result: FAILED (exit code 1)
- Last 5 lines:
```text
playwright.mine.config.ts:2:58 - error TS2307: Cannot find module './tests/e2e/gate' or its corresponding type declarations.

2 import { SCREEN_MAX_DIFF_PIXELS, SCREEN_THRESHOLD } from "./tests/e2e/gate";

Found 1 error in playwright.mine.config.ts:2
```
(Note: `app/playwright.mine.config.ts` is a pre-existing untracked file on this machine.)

### `npx vitest run`
- Result: PASSED (exit code 0)
- Numbers: Test Files 450 passed (450), 0 failed; Tests 2874 passed, 2 skipped (2876), 0 failed.
- Last 5 lines:
```text
 Test Files  450 passed (450)
      Tests  2874 passed | 2 skipped (2876)
   Start at  02:04:54
   Duration  36.98s (tests 51%, import 22%, transform 21%, worker 6%)

    Isolate  450 workers spawned · ~400ms startup each (spawn + environment, per file)
             at least ~25.29s faster with isolate: false — reuses workers across files instead of one per file
```

### `python3 scripts/test_privacy_page.py`
- Result: PASSED (exit code 0)
- Numbers: 7 tests passed, 0 failed.
- Last 5 lines:
```text
.......
----------------------------------------------------------------------
Ran 7 tests in 0.003s

OK
```

## Step 2: Every screen against its approved drawing
- Command: `npx playwright test -c playwright.locked.config.ts`
- Result: FAILED (exit code 1)
- Numbers: 0 passed, 0 failed, 733 not run.
- Error:
```text
Error: Process from config.webServer was not able to start. Exit code: 1
```
- Cause: `playwright.locked.config.ts` runs `npm run build -- --outDir dist-locked --emptyOutDir`, which runs `tsc --noEmit` first and fails on `playwright.mine.config.ts:2:58 - error TS2307: Cannot find module './tests/e2e/gate' or its corresponding type declarations.`.

## Step 3: Every browser test, Chrome's engine
- Command: `npx playwright test --project=chromium --workers=2`
- Result: FAILED (exit code 1)
- Numbers: 0 passed, 0 failed, 0 flaky, 0 skipped (tests did not start).
- Error:
```text
Error: Process from config.webServer was not able to start. Exit code: 1
```
- Cause: `playwright.config.ts` runs `npm run build` inside `webServer.command`, which fails at `tsc --noEmit` on `playwright.mine.config.ts:2`.

## Step 4: Every browser test, the iPhone's engine
- Command: `npx playwright test --project=webkit --workers=2`
- Result: FAILED (exit code 1)
- Numbers: 0 passed, 0 failed, 0 flaky, 0 skipped (tests did not start).
- Error:
```text
Error: Process from config.webServer was not able to start. Exit code: 1
```
- Cause: Same `npm run build` / `tsc --noEmit` failure on `playwright.mine.config.ts:2`.

## Step 5: The whole suite behind one button
- Command: `scripts/suite.sh all`
- Result: NOT RUN
- Reason: Docker is not running on this computer (`docker info` failed).

## Step 6: A look by hand at the new small pages
- Command: `cd app && npm run build && npx vite preview --port 4180 --strictPort`
- Result: NOT RUN
- Reason: `npm run build` failed with exit code 1 at `tsc --noEmit` on `playwright.mine.config.ts:2`, so `vite preview` could not be started on a fresh build.

## Everything that failed, in one list
- `app/playwright.mine.config.ts:2` — `npx tsc --noEmit -p .`: expected module `./tests/e2e/gate` to exist, got `TS2307: Cannot find module './tests/e2e/gate' or its corresponding type declarations.`.
- `app/playwright.locked.config.ts` — `webServer`: expected `npm run build` to succeed and start `vite preview` on port 4190, got `Exit code: 1` from `tsc --noEmit`.
- `app/playwright.config.ts` (`chromium` and `webkit`) — `webServer`: expected `npm run build` to succeed and start `vite preview` on port 4180, got `Exit code: 1` from `tsc --noEmit`.

## What I could not run, and why
- Step 2 (`playwright.locked.config.ts` tests), Step 3 (`chromium` E2E), Step 4 (`webkit` E2E), and Step 6 (manual preview): blocked because `npm run build` runs `tsc --noEmit`, which fails on the pre-existing untracked file `app/playwright.mine.config.ts` (and rules forbid modifying/deleting existing files).
- Step 5 (`scripts/suite.sh all`): Docker is not running (`Docker: no`).

## Did I change any file of the project?
No.
```text
On branch build/locked-design
Your branch is up to date with 'origin/build/locked-design'.

Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
  (commit or discard the untracked or modified content in submodules)
	modified:   knowledge/shipquick_latest (new commits, modified content, untracked content)

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	.agents/
	.claude/agents/
	.claude/handoff/
	.claude/settings.local.json.bak
	.claude/skills/
	.codex/
	.github/agents/
	.github/hooks/
	.github/skills/
	.impeccable/
	AGENTS.md
	app/playwright.mine.config.ts
	builds_and_assets/
	canvas-work/
	design/default-homescreen-wallpaper.jpg
	design/default-lockscreen-wallpaper.jpg
	design/generate_preview.py
	design/generate_preview_v3.py
	design/generate_preview_v4.py
	design/generate_preview_v5.py
	design/generate_preview_v6.py
	design/generate_preview_v7.py
	design/generate_preview_v8.py
	design/notification-preview.html
	design/preview-arrived-check.png
	design/preview-check.png
	design/preview-minimal-check.png
	design/test-android.png
	design/test-arr.png
	design/test-black-edge.png
	design/test-blinkit-full.png
	design/test-cellshaded-crop.png
	design/test-clean-cooking.png
	design/test-clean-delivered.png
	design/test-clean-island-now.png
	design/test-clean-transit.png
	design/test-cook.png
	design/test-cooking-lock.png
	design/test-delivered-lock.png
	design/test-home-orig-top.png
	design/test-inapp.png
	design/test-island-delivered.png
	design/test-island-perfect.png
	design/test-lock-perfect.png
	design/test-lockscreen-resized.png
	design/test-mode-android.png
	design/test-mode-island.png
	design/test-orig-bottom.png
	design/test-original-covered.png
	design/test-standard-android.png
	design/test-standard-island.png
	design/test-standard-lock.png
	design/test-swiggy-box.png
	design/test-top-crop.png
	design/test-v8-island.png
	design/test-v8-lock.png
	design/test-var-flame.png
	design/user-homescreen-clean.jpg
	design/user-homescreen.jpg
	design/user-lockscreen.jpg
	design/user-original-homescreen.jpg
	design/user-original-lockscreen.jpg
	design/wallpaper-cellshaded.jpg
	design/wallpaper-glass-base.jpg
	design/wallpaper-perfect.jpg
	design/wallpaper-seamless.jpg
	docs/native-android/
	docs/plans/
	docs/research/
	goserve-play-listing/
	mobile/
	mobile_native
	pitch_and_decks/
	site/src/islands/ThaliVisualizer3D.tsx
	skills-lock.json

no changes added to commit (use "git add" and/or "git commit -a")
```
