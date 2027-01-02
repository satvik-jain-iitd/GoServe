# Design changes of 1 and 2 Jan 2027 (CR-0192 to CR-0197)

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
| CR-0196 | The unpaid online order: not placed until paid (#2077) | **Locked** by the owner, 2 Jan 2027 | Build in the web app (customer), then native |
| CR-0197 | The thali is a dish in the list, in a first section named Thali | **Locked** by the owner, 2 Jan 2027 | Build in the web app (customer menu), then native |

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

## CR-0196 · The unpaid online order (GoServe #2077)

Board: `CUSTOMER-023 · final · CR-0196 · The unpaid online order: it is not placed until it is paid`
It changes the locked board `CUSTOMER-023 · final · CR-0075 · Paying online` and the paying picture on the iPhone board. Size 390 x 844.

The owner's words: "Sense hi nahi bana rahi. Order place ho gaya lekin keh raha hai Nothing was charged. Try again."
What is true: an order that is to be paid online and is not paid is **not placed**. The kitchen has not got it.

While the order is not paid (before the first try, while the UPI app is open, and after a payment that did not go through):

| Part | Was | Now |
|---|---|---|
| Heading | Order placed | `Pay to place your order` |
| Stamp | Placed (grey) | `Not paid`, in the full ink of the slip, same place, same box |
| Line under the stamp | Not paid yet / Waiting for payment | `The kitchen gets it when you pay`, in full ink |
| Steps | Placed is ticked, with "Now" | Placed is **not** ticked, no "Now" |
| Bottom bar and buttons | | **Unchanged**: the way to pay, the amount beside it, Cancel (left, walnut), Pay now / Open the app / Try again (right, filled) |

While we ask the bank, after the customer has paid again (`u4-checking-*`):
- Heading `Checking your payment`. Stamp `Checking`, in the grey of the Placed stamp. Line `Asking your bank. Do not pay again.`
- In the bar the small line says `Asking your bank`. Cancel and Try again stay in place and are asleep, so nobody pays twice.
- Placed is not ticked yet. No guess about the result.

When the bank did not answer (`u6-unsure-*`; added by the owner on 2 Jan 2027):
- `Checking your payment` shows for **2 minutes at most**. After that the screen is the Not paid state again: the same heading `Pay to place your order`, the same stamp `Not paid`.
- The line under the stamp says: `We could not confirm your payment` (one row).
- In the bar, in the small line where `Nothing was charged` stands in the other state, it says: `If money left your account, it is not lost` (one row, 12 px, as that line is today).
- Cancel and Try again are both **awake**.
- The words `Nothing was charged` must **not** appear in this state.
- **Nothing moves.** Measured: the total at y 385, the steps at 461, the two buttons at 768, the same as in every other state. The bar line reads at 8.2 to 1 (Day) and 8.9 to 1 (Night).
- The promise must be true before it ships: when a payment turns out to have gone through, the order is placed or the money is sent back.
- Rejected (`rejected-long-line/`): the first wording was one long line under the stamp ("We could not confirm your payment. If money left your account, we place your order or send the money back."). It took three rows and pushed the bill and the steps down by 40 px. The owner asked for a shorter line and approved the two lines above.

When the money has come (`u5-paid-*`): the normal Order placed screen, as the app has it today. No change.

Nothing may jump. Measured in the drawings, in all five states, Day and Night: the slip at y 116, the stamp box 151, the line 237, the total 385, the steps 461, the two buttons 768. The stamp box keeps its height whatever the stamp says. No scroll at 390 x 844.
Contrast of the new words: heading 6.5 (Day), 14.9 (Night); Not paid and its line 12.9; Checking 5.0.

Locked as drawn, the owner may still change these (he was asked and did not answer yet):
1. When the money has come the bottom bar gets shorter (the way-to-pay line goes; its top edge comes down by 52 px; the buttons do not move). This is how the app is today. Leave it as it is unless he says otherwise.
2. The line "Do not pay again" and the two sleeping buttons in the checking state were decided while drawing.
3. Decided on 2 Jan 2027: checking lasts 2 minutes at most, then the state `u6-unsure` above.

Files:
- `u1-pay`, `u2-app`, `u3-notpaid`, `u4-checking`, `u5-paid`, `u6-unsure`, each `-d` (Day) and `-n` (Night), 390 x 844. `u1-pay-s` is the short phone (360 x 640). `u2-app-412` is 412 x 915.
- `phones/ph-i-pay-d.png`: the iPhone board picture.
- `rejected-today/`: the screen as it was, Day and Night. Rejected.

These older drawings show the rejected look (Order placed + stamp Placed + not paid) and must be made again from the built app:
`drawings/zp/zp__023p-d|n|s`, `zp__023q-d`, `zp__023r-d|n`, `drawings/aic/zpx__023r-d|n`, `drawings/pay/pay__b-fail.png`, `drawings/zz2/zz__o-fail-d.png`, and any other picture of an online order with `paid_at` empty. In the gate: `app/tests/e2e/locked/order.spec.ts` (tests `zp-023p`, `zp-023q`, `zp-023r`) and their references.

Honest notes: state 5 is the app as it is. In states 1 to 3 the heading, stamp, line and tick are painted on the real screen. State 4 (checking) is painted whole; the app has no such state today. The money-back wording after a cancel is another issue (#2076) and is not part of this.

## CR-0197 · The thali is a dish in the list

Board: `CUSTOMER-013 · final · CR-0197 · The thali is a dish in the list, in a first section named Thali`
It changes the locked menu (CR-0053, 0073, 0074). Sizes 412 x 915 and 360 x 640.

The owner's words: "The thali is still being treated as an item inside the carousel but it's not the item in the carousel. Thali will be the item inside the list, like chapati or anything else, right? Just the category will be thali."

The change:
1. The line under the banner (`section.ui-thali-row` in `app/src/screens/MenuScreen.tsx`: name, price, a round +, no photo) **goes**. The banner holds only photos.
2. The list gets a section **Thali**. Every dish whose category is a thali (`isThali` in `app/src/lib/home.ts`) is a **normal row** in it: the same component as every other dish row (CR-0053). No special row.
3. **Thali is always the first section**, right under the banner. The other sections keep the order they have today. (The kitchen has no order of sections today: the customer menu is read `order("name")` and a section stands where its first dish falls. Do not build a section order here; it is another card.)
4. A thali with a count: the + becomes the counter at the same corner, as on every row (`t2-count-*`).
5. A sold-out thali: the same as any sold-out dish, and it **stays in its section** (`t3-sold-*`). Today a sold-out thali vanishes from the top ("a sold-out thali is not today's thali"); that rule goes with the line.
6. A kitchen with no thali: no Thali section, nothing else changes (`t4-none-*`, this is the app as it is).
7. Search and filter already show the thali as a normal row, with Thali first (`filterSectionsOf`). **The closed kitchen: Thali is first too** (decided by the owner on 2 Jan 2027; `t5-closed-d|n|s`). Today the closed kitchen puts the thali **after** the other rows (`rowsOf` in `MenuScreen.tsx`, from CR-0084); that order is rejected. One order everywhere: Thali, then the other sections as they are. Nothing else on the closed menu changes: the closed card, the grey photos, no +, See below, Tell me when it opens.

Nothing may jump: a thali row is 175 px high with no count, with a count and sold out, like every row. The top bar (152 high), the search and the banner (at y 156) stay where they are.

Honest notes on the pictures: both thalis show the same photo (the test menu has one thali; Non veg thali is painted in) and Non veg thali has no non-veg mark. The app shows each thali's own photo and its own mark. Prices are samples. States 1 to 3 are painted from real rows; state 4 is the app.

Files: `t1-top-d|n|s` (the menu), `t2-count-d|n`, `t3-sold-d|n`, `t4-none-d|n`, `t5-closed-d|n|s` (the closed kitchen; the real closed menu with its own Thali section moved to the start). `rejected-today/`: the menu as it was.

These 44 older drawings show the rejected line under the banner and must be made again from the built app (found by searching the text of every menu drawing):
- `drawings/aic/`: `zpx__013f-d`, `zpx__013f-n`, `zpx__013k-d`, `zpx__013k-n`
- `drawings/bar2/`: `bar__c-d0-menu`, `bar__c-d1-menu`, `bar__c-d2-menu`, `bar__v-night`
- `drawings/fin/`: `fin__night`, `fin__top-two`
- `drawings/m22/`: `m22__c-d0-menu`, `m22__c-d1-menu`, `m22__c-d2-menu`, `m22__mf-412-night`, `m22__mf-412-top`, `m22__mf-412-top2`
- `drawings/m23/`: `m23__f-412-night`, `m23__f-412-top`
- `drawings/ny/`: `nw__night-yellow`
- `drawings/story2/`: `story__back-d-3`, `story__back-n-3`
- `drawings/top/`: `top__a-360`, `top__a-night`, `top__a`, `top__b`, `top__c`
- `drawings/zmb/`: `zm__013i-d`, `zm__013i-n`
- `drawings/zp/`: `zp__013f-d`, `zp__013f-n`, `zp__013k-d`, `zp__013k-n`, `zp__n32m-d`, `zp__n32m-n`, `zp__n32t-d`, `zp__n32t-n`
- `drawings/zt8/`: `zt__m-here-d`, `zt__m-here-n`
- `drawings/zz2/`: `zz__m-360`, `zz__m-top-d`, `zz__m-top-n`
- `drawings/zz2x/`: `zz__c-open-d`, `zz__m-360`, `zz__m-top-n`

On the review board the pictures of the menu on these boards are **not redrawn yet**: CR-0053, CR-0073, CR-0074, CR-0084, G-04 (CR-0054), the proposal CR-0194, the guide tiles and the two phones boards.

## scripts/

The scripts that drew these pictures, as they were run (they hold absolute paths of the machine they ran on). They drive the built app with the gate's own helpers, change the page, and take the picture. For reference only.
