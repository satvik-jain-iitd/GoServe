Tested in a clean copy (git worktree).
# Web test report
Date and time: 2026-12-26 02:10:23 +05:30
Commit tested: 98ffa044
Computer: macOS (Darwin 25.5.0 arm64), Node v25.8.0, Docker no

## Summary table
| Step | What | Result | Passed | Failed | Shaky | Not run |
|---|---|---|---|---|---|---|
| 1a | `npx tsc --noEmit -p .` | PASSED | 1 | 0 | 0 | 0 |
| 1b | `npx vitest run` | PASSED | 2874 (450 files) | 0 | 0 | 2 skipped |
| 1c | `python3 scripts/test_privacy_page.py` | PASSED | 7 | 0 | 0 | 0 |
| 2 | `npx playwright test -c playwright.locked.config.ts` | FAILED | 683 | 50 | 0 | 0 |
| 3 | `npx playwright test --project=chromium --workers=2` | FAILED | 1587 | 1 | 0 | 4 skipped |
| 4 | `npx playwright test --project=webkit --workers=2` | PASSED | 278 | 0 | 0 | 0 |
| 5 | `scripts/suite.sh all` | NOT RUN | 0 | 0 | 0 | all (Docker not running) |
| 6 | Manual preview (`npm run build` + `vite preview`) | PARTIAL | 8 | 2 | 0 | 0 |

## Step 1: Small, fast tests

### `npx tsc --noEmit -p .`
- Result: PASSED (exit code 0)
- Output: (no output, 0 errors)

### `npx vitest run`
- Result: PASSED (exit code 0)
- Numbers: Test Files 450 passed (450), 0 failed; Tests 2874 passed, 2 skipped (2876), 0 failed.
- Last 5 lines:
```text
 Test Files  450 passed (450)
      Tests  2874 passed | 2 skipped (2876)
   Start at  02:11:20
   Duration  42.32s (tests 52%, import 21%, transform 21%, worker 6%)

    Isolate  450 workers spawned · ~458ms startup each (spawn + environment, per file)
             at least ~28.96s faster with isolate: false — reuses workers across files instead of one per file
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
- Numbers: 683 passed, 50 failed (total 733).
- Failed tests (50):
  1. `[chromium] › tests/e2e/locked/addresses.spec.ts:22:61 › v3b-009-360: the pin map`: `box extra: 183,167 116×24 ground 255,255,255/1 edge 1 225,230,221|1 225,230,221|1 225,230,221|1 225,230,221`
  2. `[chromium] › tests/e2e/locked/addresses.spec.ts:31:48 › mm-009b-d: we don't reach here yet`: `box extra: 209,304 116×24 ground 255,255,255/1 edge 1 225,230,221|1 225,230,221|1 225,230,221|1 225,230,221`
  3. `[chromium] › tests/e2e/locked/addresses.spec.ts:31:48 › mm-009b-n: we don't reach here yet`: `box extra: 209,304 116×24 ground 20,28,46/1 edge 1 94,107,136|1 94,107,136|1 94,107,136|1 94,107,136`
  4. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-numbers-d`: `words moved: “3 too far · 2 closed · 1 sold out” by 0,4.5 (should be at 76,415 180×17)` / `words moved: “Of the orders delivered today” by 0,4.5 (should be at 76,531 184×17)`
  5. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-numbers-n`: `words moved: “3 too far · 2 closed · 1 sold out” by 0,4.5 (should be at 76,415 180×17)` / `words moved: “Of the orders delivered today” by 0,4.5 (should be at 76,531 184×17)`
  6. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-numbers-s`: `words moved: “3 too far · 2 closed · 1 sold out” by 0,4.5 (should be at 76,415 180×17)`
  7. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-yesterday-d`: `words moved: “5 too far · 3 closed · 1 sold out” by 0,4.5 (should be at 76,415 181×17)` / `words moved: “Said by the customer” by 0,4.5 (should be at 76,531 133×17)`
  8. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-yesterday-n`: `words moved: “5 too far · 3 closed · 1 sold out” by 0,4.5 (should be at 76,415 181×17)` / `words moved: “Said by the customer” by 0,4.5 (should be at 76,531 133×17)`
  9. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-yesterday-s`: `words moved: “5 too far · 3 closed · 1 sold out” by 0,4.5 (should be at 76,415 181×17)`
  10. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022a-d: sold out`: `words wider: “₹99” 33.6 → 24.5`
  11. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022a-n: sold out`: `words wider: “₹99” 33.6 → 24.5`
  12. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022a-s: sold out`: `words wider: “₹99” 33.6 → 24.5`
  13. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022b-d: sold out`: `words wider: “₹99” 33.6 → 24.5`
  14. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-menu-d`: `words extra: “₹60” at 343,810 30×22`
  15. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022b-n: sold out`: `words wider: “₹99” 33.6 → 24.5`
  16. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-menu-n`: `words extra: “₹60” at 343,810 30×22`
  17. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022b-s: sold out`: `words wider: “₹99” 33.6 → 24.5`
  18. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022c-d: sold out`: `words wider: “₹81” 33.6 → 24.5`
  19. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-dish0-d`: `words moved: “Dish name” by 0,4.5 (should be at 20,273 68×17)` / `words moved: “Price” by 0,4.5 (should be at 20,363 32×17)`
  20. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-dish0-n`: `words moved: “Dish name” by 0,4.5 (should be at 20,273 68×17)` / `words moved: “Price” by 0,4.5 (should be at 20,363 32×17)`
  21. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022c-n: sold out`: `words wider: “₹81” 33.6 → 24.5`
  22. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-dish0-s`: `words moved: “Dish name” by 0,4.5 (should be at 20,245 68×17)` / `words moved: “Price” by 0,4.5 (should be at 20,335 32×17)`
  23. `[chromium] › tests/e2e/locked/bill.spec.ts:98:3 › zp-022c-s: sold out`: `words wider: “₹81” 33.6 → 24.5`
  24. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-who-d`: `words moved: “The rule · a model watches” by 0,4.5 (should be at 76,272 165×17)`
  25. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-who-n`: `words moved: “The rule · a model watches” by 0,4.5 (should be at 76,272 165×17)`
  26. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ai-a-who-s`: `words moved: “The rule · a model watches” by 0,4.5 (should be at 76,272 165×17)`
  27. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ad-067pay-d`: `words moved: “Add” by 0,4.5 (should be at 366,314 26×17)` / `words moved: “None yet. Riders cannot take UPI.” by 0,4.5 (should be at 76,326 207×17)`
  28. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ad-067pay-n`: `words moved: “Add” by 0,4.5 (should be at 366,314 26×17)` / `words moved: “None yet. Riders cannot take UPI.” by 0,4.5 (should be at 76,326 207×17)`
  29. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ad-067pay-s`: `words moved: “Add” by 0,4.5 (should be at 314,314 26×17)` / `words moved: “None yet. Riders cannot take UPI.” by 0,4.5 (should be at 76,326 207×17)`
  30. `[chromium] › tests/e2e/locked/admin.spec.ts:29:148 › ad-067fees-s`: `words moved: “Delivery fee” by 0,-9.5 (should be at 36,169 88×18)` / `words missing: “On every order · ₹0 to ₹200” at 36,191 170×17`
  31. `[chromium] › tests/e2e/locked/menu.spec.ts:52:90 › nt-032-dish-d: a sold-out dish can be waited for`: `words extra: “₹100” at 28,795 40×22`
  32. `[chromium] › tests/e2e/locked/menu.spec.ts:52:90 › nt-032-dish-n: a sold-out dish can be waited for`: `words extra: “₹100” at 28,795 40×22`
  33. `[chromium] › tests/e2e/locked/menu.spec.ts:52:90 › nt-032-told-d: a sold-out dish can be waited for`: `words extra: “₹100” at 28,795 40×22`
  34. `[chromium] › tests/e2e/locked/menu.spec.ts:52:90 › nt-032-told-n: a sold-out dish can be waited for`: `words extra: “₹100” at 28,795 40×22`
  35. `[chromium] › tests/e2e/locked/kitchen.spec.ts:124:20 › ai-k-count-d: What is left?`: `words moved: “All sold? Leave it at 0.” by 0,-4.5 (should be at 36,154 135×17)`
  36. `[chromium] › tests/e2e/locked/kitchen.spec.ts:124:20 › ai-k-count-n: What is left?`: `words moved: “All sold? Leave it at 0.” by 0,-4.5 (should be at 36,154 135×17)`
  37. `[chromium] › tests/e2e/locked/kitchen.spec.ts:124:20 › ai-k-count-s: What is left?`: `words moved: “All sold? Leave it at 0.” by 0,-4.5 (should be at 36,154 135×17)`
  38. `[chromium] › tests/e2e/locked/kitchen.spec.ts:136:20 › ai-k-buy-d: tomorrow's shopping`: `words moved: “What is still in the store is taken off.” by 0,-4.5 (should be at 36,154 225×17)`
  39. `[chromium] › tests/e2e/locked/kitchen.spec.ts:136:20 › ai-k-buy-n: tomorrow's shopping`: `words moved: “What is still in the store is taken off.” by 0,-4.5 (should be at 36,154 225×17)`
  40. `[chromium] › tests/e2e/locked/kitchen.spec.ts:136:20 › ai-k-buy-s: tomorrow's shopping`: `words moved: “What is still in the store is taken off.” by 0,-4.5 (should be at 36,154 225×17)`
  41. `[chromium] › tests/e2e/locked/other-moments.spec.ts:91:48 › mm-009c-d: the place could not be checked`: `box extra: 209,304 116×24 ground 255,255,255/1 edge 1 225,230,221|1 225,230,221|1 225,230,221|1 225,230,221`
  42. `[chromium] › tests/e2e/locked/other-moments.spec.ts:91:48 › mm-009c-n: the place could not be checked`: `box extra: 209,304 116×24 ground 20,28,46/1 edge 1 94,107,136|1 94,107,136|1 94,107,136|1 94,107,136`
  43. `[chromium] › tests/e2e/locked/place.spec.ts:16:48 › v3-007-d: order alerts`: `Error: expect(locator).toBeVisible() failed — Locator: getByRole('heading', { name: 'Get order alerts' }) — element(s) not found`
  44. `[chromium] › tests/e2e/locked/place.spec.ts:16:48 › v3-007-360: order alerts`: `Error: expect(locator).toBeVisible() failed — Locator: getByRole('heading', { name: 'Get order alerts' }) — element(s) not found`
  45. `[chromium] › tests/e2e/locked/you.spec.ts:37:34 › ai-c-you-d: You`: `words moved: “Order alerts” by 0,-5.4 (should be at 37,406 83×17)` / `words moved: “Look” by 0,29.8 (should be at 37,458 29×16)`
  46. `[chromium] › tests/e2e/locked/you.spec.ts:37:34 › ai-c-you-n: You`: `words moved: “Order alerts” by 0,-5.4 (should be at 37,406 83×17)` / `words moved: “Look” by 0,29.8 (should be at 37,458 29×16)`
  47. `[chromium] › tests/e2e/locked/you.spec.ts:37:34 › ai-c-you-s: You`: `words moved: “Order alerts” by 0,-5.4 (should be at 37,406 83×17)` / `words moved: “Look” by 0,50.1 (should be at 37,458 29×16)`
  48. `[chromium] › tests/e2e/locked/you.spec.ts:44:29 › mm-029a-d: You, nothing saved yet`: `words moved: “Order alerts” by 0,-5.4 (should be at 37,406 83×17)` / `words moved: “Look” by 0,29.8 (should be at 37,458 29×16)`
  49. `[chromium] › tests/e2e/locked/you.spec.ts:44:29 › mm-029a-n: You, nothing saved yet`: `words moved: “Order alerts” by 0,-5.4 (should be at 37,406 83×17)` / `words moved: “Look” by 0,29.8 (should be at 37,458 29×16)`
  50. `[chromium] › tests/e2e/locked/you.spec.ts:51:1 › zp-030-d: You, the details are open`: `words moved: “Order alerts” by 0,-5.4 (should be at 37,569 83×17)` / `words moved: “Look” by 0,29.8 (should be at 37,621 29×16)`

## Step 3: Every browser test, Chrome's engine
- Command: `npx playwright test --project=chromium --workers=2`
- Result: FAILED (exit code 1)
- Numbers: 1587 passed, 1 failed, 0 flaky, 4 skipped (total 1592).
- Failed test:
  - File: `tests/e2e/welcome-review.spec.ts:21:3`
  - Test name: `CR-0006: Terms and Privacy are easy to hit › Given the welcome, when I tap 15 px above the word Terms, then the Terms page opens; the words look the same`
  - Error:
```text
    Error: expect(page).toHaveURL(expected) failed

    Expected pattern: /\/terms\/$/
    Received string:  "http://localhost:4180/customer/"
    Timeout: 5000ms

    Call log:
      - Expect "toHaveURL" with timeout 5000ms
        14 × locator resolved to <html lang="en" data-theme="day">…</html>
           - unexpected value "http://localhost:4180/customer/"
```

## Step 4: Every browser test, the iPhone's engine
- Command: `npx playwright test --project=webkit --workers=2`
- Result: PASSED (exit code 0)
- Numbers: 278 passed, 0 failed, 0 flaky, 0 skipped (4.4m).

## Step 5: The whole suite behind one button
- Command: `scripts/suite.sh all`
- Result: NOT RUN
- Reason: `docker info` failed (Docker is not running on this computer).

## Step 6: A look by hand at the new small pages
- Command: `npm run build && npx vite preview --port 4180 --strictPort` (inspected with Playwright at 412x915 and 1280x800)
- Results:
  - `http://localhost:4180/`: jumped to `/customer/`, but blank page (`innerText.trim().length === 0`) because `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not configured in a plain `npm run build`.
  - `http://localhost:4180/privacy/`: opens, looks whole (no sideways scroll, no broken images).
  - `http://localhost:4180/privacy/full/`: opens, looks whole.
  - `http://localhost:4180/terms/`: opens, looks whole.
  - `http://localhost:4180/terms/full/`: opens, looks whole.
  - `http://localhost:4180/refunds/`: opens, looks whole.
  - `http://localhost:4180/delivery/`: opens, looks whole.
  - `http://localhost:4180/contact/`: opens, looks whole.
  - `http://localhost:4180/get/` (412x915): opens, no sideways scroll, 2 broken images (`/food/roti.webp`, `/food/dal.webp`).
  - `http://localhost:4180/get/` (1280x800): opens, no sideways scroll, shows QR code.

## Everything that failed, in one list
- `tests/e2e/locked/*.spec.ts` (50 tests) — expected `[]` drawing diff (or heading `Get order alerts` in `place.spec.ts`), got layout/text/box diffs or missing heading.
- `tests/e2e/welcome-review.spec.ts:21:3` — `CR-0006`: expected URL `/\/terms\/$/`, got `http://localhost:4180/customer/`.
- `http://localhost:4180/` (Step 6) — jumped to `/customer/` but rendered blank without Supabase env vars.
- `http://localhost:4180/get/` (Step 6) — 2 broken images (`/food/roti.webp`, `/food/dal.webp`).

## What I could not run, and why
- Step 5 (`scripts/suite.sh all`): Docker is not running (`docker info` failed).

## Did I change any file of the project?
No.
```text
Not currently on any branch.
nothing to commit, working tree clean
```
