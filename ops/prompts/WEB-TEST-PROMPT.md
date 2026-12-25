# Task for Antigravity: test the web app and write a report. Change nothing.

You are in the repository GoServe, branch `build/locked-design`. Read this whole file first.

## The one goal

Run every test listed below, in the order given, and write what happened into one report file. You are a tester, not a developer.

## Rules. Every one is absolute.

1. You do not change, create, move, rename or delete any file of the project. The only file you may create is `ops/prompts/WEB-TEST-REPORT.md`.
2. If a test fails, you do NOT fix it. You do not touch the test and you do not touch the code. You copy the failure into the report and go on with the next step.
3. Work only on the branch `build/locked-design`. Never `main`. Never merge, rebase, reset, force push or delete a branch.
4. Never run a command against a real server. Never type or use a real key, password or token. Every test below uses a pretend server on your own computer.
5. Never run `npm audit fix`, `npm update`, `npm install <something>`, or any command that changes `package.json` or `package-lock.json`. Only `npm ci`.
6. Never use `--update-snapshots`, `-u`, `--fix`, or any flag that writes files.
7. A step that you could not run is written as NOT RUN with the reason. Never write PASSED for something you did not see pass.
8. Before you finish, run `git status`. The only changed or new file may be `ops/prompts/WEB-TEST-REPORT.md` (folders `app/node_modules`, `app/dist*`, `app/test-results`, `suite-out` are ignored by git and are fine). If anything else is listed, run `git checkout -- <file>` for it.

## What you need on the computer

Node 22, Python 3, Docker (running), `psql`, Deno. If one is missing, the steps that need it are NOT RUN; do not install system software without asking the owner.

## Steps

### Step 0. Where you are

```
git checkout build/locked-design
git pull origin build/locked-design
git log --oneline -1
cd app
npm ci
npx playwright install chromium webkit
```

Write the commit id into the report.

### Step 1. Small, fast tests (about 3 minutes)

Run each command. Write PASSED or FAILED and the last 5 lines of its output.

```
npx tsc --noEmit -p .
npx vitest run
cd .. && python3 scripts/test_privacy_page.py && cd app
```

For `vitest`, also write the numbers: test files passed/failed, tests passed/failed.

### Step 2. Every screen against its approved drawing (about 15 minutes)

```
npx playwright test -c playwright.locked.config.ts
```

Expected on 26 Dec 2026: 733 passed. Write the numbers. For every failed test write its name and the first 10 lines of its error.

### Step 3. Every browser test, Chrome's engine (about 30 minutes)

```
npx playwright test --project=chromium --workers=2
```

Write: passed, failed, flaky, skipped. For every failed test: file, test name, first 10 lines of the error.
If more than 5 tests fail, run ONLY the failed ones once more, each alone:

```
npx playwright test <file> -g "<test name>" --project=chromium --workers=1
```

and write for each: "failed again" or "passed alone". A test that passes alone is written as SHAKY, not as passed.

### Step 4. Every browser test, the iPhone's engine (about 8 minutes)

```
npx playwright test --project=webkit --workers=2
```

Same reporting as step 3.

### Step 5. The whole suite behind one button (about 60 to 90 minutes; needs Docker)

```
cd ..
scripts/suite.sh all
```

It starts a pretend city on your computer (database, server functions, four apps) and runs: the database rules, the server functions, 50 stories with four apps at once, a rush of orders, and the browser tests again. It writes `suite-out/report.html` and one log per part in `suite-out/`.

When it ends, write for each line of `suite-out/steps.*.jsonl`: part, step, code (0 means passed), seconds. For each step with a code that is not 0, write the last 30 lines of `suite-out/<part>.<step>.log`.

If `scripts/suite.sh all` cannot start (Docker missing, a port in use), write the exact message and mark step 5 NOT RUN. Do not try to repair the computer.

### Step 6. A look by hand at the new small pages (about 5 minutes)

Start the built pages:

```
cd app
npm run build
npx vite preview --port 4180 --strictPort
```

Open these addresses in a browser window about 412 wide and 915 high, and for each write "opens, looks whole" or what is wrong (blank page, broken picture, text cut, sideways scroll):

- http://localhost:4180/ (must jump to /customer/)
- http://localhost:4180/privacy/ and /privacy/full/
- http://localhost:4180/terms/ and /terms/full/
- http://localhost:4180/refunds/
- http://localhost:4180/delivery/
- http://localhost:4180/contact/
- http://localhost:4180/get/ (once in a phone-sized window, once in a window 1280 wide: the wide one must show a QR code)

Stop the preview with Ctrl+C.

### Step 7. Write the report

Create `ops/prompts/WEB-TEST-REPORT.md`:

```
# Web test report
Date and time:
Commit tested:
Computer: (operating system, Node version, Docker yes/no)

## Summary table
| Step | What | Result | Passed | Failed | Shaky | Not run |

## Step 1 ... Step 6
(for each: the command, PASSED / FAILED / NOT RUN, the numbers, every failure with its name and error text)

## Everything that failed, in one list
(file, test name, one line of what it expected and what it got)

## What I could not run, and why

## Did I change any file of the project?
(must be: No. Paste the output of `git status` here.)
```

### Step 8. Save the report

```
cd <the repository's top folder>
git status
git add ops/prompts/WEB-TEST-REPORT.md
git commit -m "docs(test): web test report"
git push origin build/locked-design
```

If the push is refused: `git pull --no-rebase origin build/locked-design` once, then push again. If refused again, stop and say so.

Say only: "Done. The report is in ops/prompts/WEB-TEST-REPORT.md." Do not start any other work.
