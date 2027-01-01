# Task for Antigravity: carry the finished web app into the native app (React Native, with Kotlin where the phone needs it)

You work in the repository `goserve-native`. The finished web app is in another repository, `GoServe`, branch `build/locked-design`; you only READ it. Read this whole file before you do anything.

## What exists already. Do not build it again.

`goserve-native` is an Expo (React Native) project with four apps and shared packages:

- `apps/customer`, `apps/kitchen`, `apps/rider`, `apps/admin-ops`
- `packages/design-system`, `packages/ui-components`, `packages/domain-models`, `packages/api-client`, `packages/authentication`, `packages/validation`, `packages/shared-utils`
- Kotlin parts, already started: `packages/native-loud-alert` (the bell), `packages/native-order-card` (the live order card and the push service), `packages/native-rider-location`, `packages/native-sms-code`, `packages/native-google`

The owner paused this work in the middle. Some screens are done, some are half done, some are missing. Your first job is to find out which, not to write code.

## Rules. Every one is absolute.

1. Before anything else read, in `goserve-native`: `CLAUDE.md`, `AGENTS.md`, `RULES.md`, `STATE.md`, `CONTEXT.md`, `README.md`. If a rule there is stricter than a rule here, the stricter one wins. If they contradict each other, stop and ask the owner.
2. Never work on `main`. Make one new branch from the branch the owner names (ask him which; if he does not say, use the newest of the existing work branches and tell him which one you took): `git checkout -b native/port-<short name>`. Never merge, never rebase, never force push, never `git reset --hard`, never delete a branch.
3. Never write in the repository `GoServe`. It is read only.
4. Never delete or rewrite a file that exists. Never rename a package. Never change `package.json` versions, `app.json` package ids, `google-services.json`, `GoogleService-Info.plist`, signing settings, or anything in `.github/`.
5. The Android package ids stay exactly: `in.goserve.customer`, `in.goserve.kitchen`, `in.goserve.rider`, `in.goserve.admin`.
6. One screen (or one Kotlin part) per commit. Small commits. Message: `feat(<app>): <screen name>`, 72 characters or fewer.
7. Never invent a word, a colour, a size or a rule. Every word a person reads is copied from the web app's file for that screen. Every rule of money, time and order status is copied from the web app's `app/src/lib/` file, with its test.
8. Never talk to the live server. Never put a key, password or token in a file. The server's public address and public key come from `.env` as `.env.example` shows.
9. No server changes. The native app uses the same server rules (RPC names, tables) as the web app. If a screen seems to need a new server rule, stop and write it in the report.
10. If you are not sure, do nothing and write the question in the report.
11. No cloud builds (no `eas build`). Local builds only.

## The source of truth, in `GoServe` (branch `build/locked-design`)

- Screens: `app/src/screens/*.tsx` (customer: `App.tsx` and the screens it shows; kitchen: `KitchenScreen.tsx`, `KitchenToday.tsx`, `KitchenShopping.tsx`; rider: `RiderScreen.tsx`; admin: `Admin*.tsx`).
- Look: `app/src/ui/look.css`, `app/src/ui/staff.css`, `app/src/styles/tokens.css`.
- Rules without screen: `app/src/lib/*.ts`, each with tests in `app/tests/unit/`.
- The exact measurements of every approved drawing: `app/tests/e2e/locked/refs/*.json` (words, place, size, colour of each screen, by drawing name).
- What the phone itself does in the Android shell, in Kotlin: `ops/android/customer/app/src/main/java/in/goserve/customer/`. Read `ops/android/customer/STAFF-APPS.md` first. The files to carry over:
  - `StaffAlert.kt`, `RingService.kt`, `NoticeActionReceiver.kt`: the bell with the app closed, over the lock screen, and the buttons on an alert → into `packages/native-loud-alert`.
  - `OrderNotificationHelper.kt`, `OrderStage.kt`, `GoServeFCMService.kt`: the customer's live order card → into `packages/native-order-card`.
  - `RiderPlaceService.kt`: the rider's place every 10 seconds with the app closed → into `packages/native-rider-location`.
  - `LocationAsk.kt`, `PendingAsk.kt`: when to ask for location and alerts → the same rules in the app's permission code.
  - `GoogleAnswer.kt`: Google sign-in → `packages/native-google` (already there; compare, do not duplicate).
  - The message from the server: the whole alert is JSON text in the push data field `m` (`supabase/functions/_shared/fcm.ts`, `noticeData`). Fields: title, body, level (ring, sound, silent), tag, send, receipt, buttons, url, stop.
  - What the app tells the server by itself: `notice_heard_v1`, `notice_act_v1`, `device_beat_v1`, `rider_ping` (see `Server.kt`).

## Steps

### Step 1. Inventory. No code.

Make the file `docs/PORT-INVENTORY.md` with one table for each of the four apps:

| Web screen (file in GoServe) | Native screen (file in goserve-native) | State |

State is one of: DONE (exists and matches the web words), HALF (exists, something is missing: say what), MISSING.
Add a fifth table for the Kotlin parts: for each file listed above, does its native package already do the same? DONE, HALF, MISSING.

Commit only this file: `docs(port): inventory`. Push the branch. STOP and show the owner the tables. Go on only when he says so.

### Step 2. The Kotlin parts first (the app is useless without them)

Order: 1. the kitchen's bell with the app closed. 2. the rider's bell. 3. the rider's place with the app closed. 4. the customer's live order card. 5. buttons on an alert.

For each part:
1. Open the Kotlin file in GoServe and the package in goserve-native side by side.
2. If the package already does it: change nothing, write DONE in the inventory.
3. If something is missing: add only the missing piece, in the package's own style (these are Expo modules: the Kotlin class, the module definition, the TypeScript wrapper in `src/`). Keep the same channel ids, the same rpc names, the same 60 seconds for a bell, the same 10 seconds for the place.
4. Write a unit test for every rule that needs no phone (for example: which level rings, which button is done by the server, when an old message is dropped), in the package's test folder, in the style of the tests that are there.
5. Run the package's tests and the app's type check (the commands are in `README.md` and `package.json` of goserve-native). Commit.

### Step 3. Screens, one app at a time, in this order: kitchen, rider, customer, admin

For each MISSING or HALF screen of the inventory:
1. Read the web screen file and its drawing's measurements in `app/tests/e2e/locked/refs/`.
2. Build it with the components of `packages/ui-components` and the tokens of `packages/design-system`. If a component is missing, add it there, once, and reuse it.
3. Copy every word exactly. Copy the rules from `app/src/lib/` into `packages/domain-models` or `packages/shared-utils` (look first: it may already be there) together with their unit tests, translated to the test tool goserve-native uses.
4. Server calls go through `packages/api-client` with the same RPC names as the web app.
5. Run type check and unit tests. Commit this one screen.
6. Update its line in `docs/PORT-INVENTORY.md`.

After each app: run the Maestro flows of that app in `.maestro/` if an emulator is available; write the result in the report. Then STOP and tell the owner before the next app.

### Step 4. Report

Keep `docs/PORT-REPORT.md` up to date after every commit:

```
# Port report
Branch:
## Done in this session (commit, screen or part, tests run and their result)
## Not done, and why
## Questions for the owner
## Things I saw that look wrong but did not touch
```

Write only true things. A test you did not run is NOT RUN.

### What you never do

- You never "improve" a screen, a word or a rule.
- You never remove a screen or a package because it looks unused.
- You never switch the project to another navigation library, state library or build tool.
- You never touch iPhone-only native code (Swift) in this task; write what iPhone needs into the report.
