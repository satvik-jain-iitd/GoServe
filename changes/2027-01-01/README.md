# Design changes of 1 Jan 2027 (CR-0192 to CR-0195)

For the coder (Claude Code). These are changes the owner made to the locked design after 24 Dec 2026.
The drawings in `drawings/` (24 Dec) stay as they were. Where a change below touches a screen, **the pictures in this folder win**.

Review board (the source of truth, with every picture and its notes):
https://claude.ai/code/artifact/e25413d0-12cc-4a23-a6c3-9c831e4fbc24

| Card | What | State | What to do |
|---|---|---|---|
| CR-0192 | Sign in without the photo | **Locked** by the owner, 1 Jan 2027 | Build in the web app, then the native customer app |
| CR-0193 | A fast answer shows no waiting | **Built** and pushed | Nothing to build. See below |
| CR-0194 | The order on the menu: Delivered, more than one order | **Proposal. NOT approved** | **Do not build.** Wait for the owner |
| CR-0195 | What is left? Another dish was left (#2072) | **Locked** by the owner, 1 Jan 2027 | Build in the web app (kitchen), then native |

All pictures were drawn on the real app (`build/locked-design`) with test data, then changed in the page. The new parts are painted; they are not built. Pictures are at 2x.

## CR-0192 · Sign in without the photo

Board: `CUSTOMER-003 to 006 · final · CR-0192 · Sign in without the photo: nothing moves when the keyboard opens`

Why: on a phone the keyboard covered the photo, pushed the field up and the button stuck to the keys. The owner found it disturbing.

The rule:
- On the sign-in steps (screens 003 to 006: phone, email, password, code) the sheet shows **no photo and no carousel**.
- The field sits right under the heading and its small line, and **stays there**. Keyboard open or closed, nothing on the screen moves.
- In the drawings the answer block starts at y = 150 on both 412 x 915 and 360 x 640. It was placed at `max(top bar bottom, small line bottom + 14) + 22`.
- The empty space below the field holds **no words** (the owner removed a line that was tried there).
- The photo carousel on the menu and elsewhere is **not** touched.
- The keyboards in the pictures are plain stand-ins, not a phone's own.

Files:
- `CR-0192-sign-in-without-photo/*.png`: 33 pictures. Each file has the **same name as the gate drawing it replaces** (`app/tests/e2e/locked/refs/`, screens 003 to 006).
- `phones/ph-i-004-d.png`, `phones/ph-a-004-d.png`: the code step on iPhone and Android.

To do:
1. Web app: `app/src/ui/Ask.tsx`, `app/src/screens/OtpSheet.tsx` (the photo is passed to `Ask` on every step today).
2. Make the gate references for these screens again from the built app, and compare them with these pictures.
3. Native customer app: the same sign-in steps.
4. Not part of the design, but reported by the owner: on iPhone the top edge shakes a little with every digit typed. Suspect: `useSheetFit()` in `Ask.tsx` follows `visualViewport`. Not looked into yet.

Learnings and the list of other screens where a keyboard opens (none checked yet): Project doc `claude/goserve-learning-keyboard-and-the-sign-in-photo.md`.

## CR-0193 · A fast answer shows no waiting

Already built: commit `d28b05de` on `build/locked-design` ("feat(ui): a fast answer shows no waiting (CR-0193)").
An answer that comes within 450 ms shows no waiting line and no dimming; only a real wait shows them. `--gs-wait: 450ms` in `app/src/ui/ui.css`.
The rule text is in `app/tests/e2e/locked/rules/customer-to-the-bill.md`. It changes CR-0095. No drawing changes.
Open: the owner has not yet judged 450 ms on a phone.

## CR-0194 · The order on the menu (PROPOSAL, NOT LOCKED)

Board: `CUSTOMER-013 and 023 · proposal · CR-0194 · The order on the menu: every state, Delivered, and more than one order`

**Do not build this.** The owner has not approved it. The pictures are here only so that they are not lost.
- Six pictures show what the app does today (placed, cooking, ready, on the way, at the door, declined).
- The rest are the idea: a Delivered state, small marks under the pill when there is more than one order, a swipe to the next order, newest first.
- Not decided: how long Delivered stays and its words; whether the pill hides while the bill bar shows.

## CR-0195 · What is left? Another dish was left (GoServe #2072)

Board: `KITCHEN-041 · final · CR-0195 · What is left? Another dish was left`
It adds to the approved board `KITCHEN-041 and 042 · CR-0111 … AI: CR-0139, 0140`. That board is not redrawn. Screen: `app/src/screens/KitchenLeft.tsx`. Size 390 x 844.

The gap: the screen lists only dishes that sold today or were kept from yesterday. A dish that was cooked and never sold is not there, so the cook cannot count it.

The change:
1. **A button under the dish list**, above "Where do the N plates go?" and above Close and Save: a plus sign and the words `Another dish was left`.
   - A rectangle, 6 px corners, 52 px high, full width, outlined like the other outlined buttons, words 16 px. **No pill.** 12 px above it.
2. **A tap opens a sheet from below**: heading `Which dish?`, `Close` at the top right, one small line `On the menu, not in the list yet. Tap one.`
   - It lists the menu dishes that are **not** in the list, as tiles, **three in a row**: the dish photo, its name under it. 6 px corners.
3. **A tap on a tile** closes the sheet. The dish joins the end of the list as a normal row with the **same minus and plus counter**, at 0. Under the name it says `Not sold today` (other rows say "12 sold").
4. **No typing anywhere.** The cook only picks.

When the button shows:
- A menu dish is not in the list: the button shows.
- Nothing sold today: the list is empty and **only the button** shows (`lf-4-none-d.png`).
- Every menu dish is already in the list: **no button** (`lf-5-all-d.png`).

What must not move: the top, the card "Plates left in each pot", every row, Close and Save, and "Where do the N plates go?" with its four answers. The only shift: that question sits lower by the height of the button (64 px). The owner was told and approved.

Honest notes on the pictures:
- Every tile in the sheet shows the **same photo**, because the drawing was painted from one picture. The real screen must show each dish's own photo.
- The sheet in the picture has 14 px top corners and a 45% dark backdrop. Use what the app's other bottom sheets use.
- Not decided by the owner: what Save does with a picked dish that is left at 0. Treat it like any other row at 0 unless he says otherwise.

Pictures: `lf-1-button-d` (the button), `lf-2-list-d` (the open list), `lf-3-picked-d` (after Poha is picked), `lf-4-none-d`, `lf-5-all-d`, and `-n` for Night.

## scripts/

The scripts that drew these pictures, as they were run (they hold absolute paths of the machine they ran on). They drive the built app with the gate's own helpers, change the page, and take the picture. For reference only.
