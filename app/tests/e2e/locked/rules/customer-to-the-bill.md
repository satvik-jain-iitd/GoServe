# The rules of the locked design: the customer app, from the opening to the bill

Made by a script from the design review on 24 Dec 2026. These are the approved rules in words; the approved measurements of the same screens stand in `../refs/`. Everything here is locked: nothing is changed, added or left out while building. Where a rule and a drawing seem to disagree, the drawing goes first, then the rule with the higher number.

## Rules for every screen

### CR-0178 · One design for the three; only what the phone itself does is different

- **Build:** One design in React Native. About nine screens in ten are the same to the pixel. What differs is on one page, PHONES: the phone's own questions, the code, the map, the way back from a UPI app, the edges of the screen. The TWA is marked and goes when the two apps are in the shops.
- **Right when:** Every screen on the first page carries a mark if one phone differs. A screen without a mark is built once.

### CR-0054 · Colour roles: white page, green for the way forward, yellow for what you add

- **Build:** Every page is white in Day, with light clean lines (#E8ECE5); every text field is white. Green (#45654E): the top, the one main button, links, the veg mark. Yellow (#FFDE59): what you add, what is marked, and the marks on the green top. Terracotta (#C17D46): the rider and his stamp, On the way; nothing else. Walnut (#7A3B20): danger only. Night: navy pages; yellow on the way forward, on links and on what is chosen (CR-0077, CR-0094).
- **Right when:** Every word pair is at least 4.5 : 1 and every control edge at least 3 : 1; no state is told by colour alone; the 48 accepted screen pictures are re-made and looked at one by one.

### CR-0079 · One story: one coloured top on every screen, only its height changes

- **Build:** Every customer screen has the same top: green in Day, navy in Night, 20 px round lower corners, white words, yellow marks. It starts at the upper edge of the screen; the title stands on it. The logo shows only in the opening. What matters stands on the top's lower half: the photo, the bill, the letter. The answer is at the thumb: one main button, 56 px tall, 20 px from the sides, in the same place. Two choices share one joined bar.
- **Right when:** No beige shows on any screen. The photo, the button and the page edges line up from the welcome to the order page. Nothing jumps between two steps of sign-in. With reduce motion the screens change softly.

### CR-0077 · One look for every screen: the welcome matches the menu, and Night's colour is yellow

- **A later rule goes first:** Night's buttons: CR-0094.
- **Build:** Night has one: yellow (#FFDE59), on the way forward, on links and on what you have chosen; the other buttons are white (CR-0094). Titles are white; a field's edge is quiet grey until you type (the menu's search keeps its yellow edge); the veg mark stays green. The welcome takes the menu's shape in Day and Night: the coloured top with 20 px lower corners, photo corners 10 px, 20 px at the sides, the photo's bars at the bottom with the running one yellow. In Day the main button stays green.
- **Right when:** No lime button, link or tab on any Night screen. Every word and icon at least 4.5 : 1. The photo, button and page edges line up between the welcome, the menu and SCREEN-011. Words and touch areas do not change.

### CR-0083 · Two answers stand on one level: back on the left, forward on the right

- **Build:** Wherever a screen has two answers they share one bar, half and half, on one level. The one that goes back or stops is on the left; the one that moves on is on the right and is the filled one. An icon and a short word each. A warning is walnut.
- **Right when:** On every screen of every GoServe app: two answers are never stacked. The left half never moves the customer on; the right half does. Each half is 56 px tall.

### CR-0072 · No count or amount inside a button: the line sits above it

- **Build:** The count and the amount sit on one centred line above the button. The button holds only its words, centred: “View bill ›”. The native app's menu already works this way. Pay now on the order page follows the same rule on its own card, CR-0075.
- **Right when:** At 412 and 360 px wide, with 1 item and with 2000 items · ₹2,20,000: the button's size, words and place are the same. A screen reader hears the count and the amount, then the button.

### CR-0055 · Optional extras stay folded until tapped

- **Build:** One rule. On a screen whose job is something else (paying a bill), an optional extra is one row with a +, 48 px tall: “Add a note for the kitchen”, “Add a code”. A tap opens the field with the cursor in it. A field with something in it stays open and shows it. Emptied and left, it folds back. On a form whose job is to fill fields (add a dish, add a kitchen) fields stay open.
- **Right when:** Given the bill with no note, one row “Add a note for the kitchen” shows and no box; a tap opens the box with the cursor in it; with a note typed the box stays; a screen reader hears the row as a button, collapsed or expanded.

### CR-0094 · Night: yellow for the one way forward, white for the other buttons

- **Build:** One filled yellow button on a screen: the way forward. Every other button: soft white words (#E3E8F2) and a quiet grey edge (#7C89A6). Yellow words: links only (Change, Help, View all). What is chosen: navy ground, yellow edge, yellow word. Good news: a green tick and white words. A sleeping button: navy, white words at 66%. Danger: walnut ground with white words when the tap does it, light walnut words when it only asks. Empty ticks are empty. Behind a sheet: navy. Resend code and Get a call are one step lighter in Day too (weight 600), because they only help.
- **Right when:** On every Night screen: one filled yellow button at most (the small + and its counter aside), no light green ground, every word at least 4.5 : 1, every edge of a control at least 3 : 1.

### CR-0095 · The moving line: yellow on a dark button, Day and Night, on every button that waits

- **Build:** After a tap the button works: a 4 px line at its foot fills from left to right in yellow (#FFDE59). Day: on the green button. Night: the yellow button turns blue (#2B3A5C) with white words while it works, so the line is yellow on dark there too. What you typed and every line you read stay at full strength, so they can be read and checked. The other buttons cannot be tapped and go one step quieter, but their words stay at least 4.5 : 1. On a walnut button the same yellow line.
- **Right when:** The line shows within 0.1 s of the tap, reaches 90% in 3 s and fills up when the answer comes. The button keeps its size, its words and its place. A second tap does nothing. Yellow on green 4.9 : 1, on blue 8.5 : 1, on walnut 6.4 : 1. Resting words 4.9 : 1 in Day (#667569) and 6 : 1 or more in Night (#9AA5BD). With reduce motion on, the line stands still at 90%.

### CR-0193 · A fast answer shows no waiting (owner, 1 Jan 2027; changes CR-0095)

- **Why:** The line ran on every button for every tap, so the app looked slow even when the answer came at once.
- **Build:** For the first 0.45 s after a tap nothing about waiting is shown: no line, no blue in Night, no resting of the other buttons. If the answer has not come by then, all three start together and go on as CR-0095 says. A second tap is refused from the first moment, as before.
- **Right when:** An answer within 0.45 s leaves the button looking as it did. A slower one shows the line from 0.45 s. The button keeps its size, its words and its place in both cases.

### CR-0149 · The customer app's other moments, in the new look

- **Build:** Each one stands on the board of its own screen now, under Other moments. One rule for all: one short line, always in the same place, right above the button that helps. What the customer typed is wrong: walnut. The network: plain ink. Yellow is a note, never an error.
- **Right when:** No screen of the app can show a state that is not drawn. No line pushes a button away from the thumb.

## 001 · The opening

Numbers and curves of the two films: `app/src/lib/opening.ts` (plain functions of the time). CR-0050 (the rising name) and CR-0063 are taken over by CR-0080: never build them.

### CR-0080 · The opening: the box opens on the first open, the pin opens every day

- **Build:** The logo shows once, on the opening, in its own colours, and stands still. First open on a phone: 5.0 s, the logo 1.9 s of it; the letters leave, the pin comes to the centre and becomes the lid of a box; the lid lifts, the food is inside; the open lid becomes the green top, the food becomes the photo. Every later open: 2.7 s, the logo 1.2 s of it; the pin's plate fills with food and opens; the pin's green becomes the top. Signed in, it opens into the menu; signed out, into Sign in to start. One thing moves at a time. The loading runs behind it; a tap goes straight on; if the answer is late, the logo waits. Night: the same, in the Night logo's colours; the lid's inside is the navy top. Reduce motion: the logo, then a cross-fade.
- **Right when:** First open after install: the box, once. The next open: the pin. The logo's still time is at least 0.6 s (daily) and 1.0 s (first). A tap at any time shows the next screen within 0.2 s. With reduce motion nothing grows or turns.

### CR-0045 · Try again gets a 48 px touch area

- **Build:** Its touch area grows to 48 px tall, unseen, as the sign-in links got in CR-0015 and CR-0021. The button looks the same.
- **Right when:** Given the stalled screen or the no-internet screen at 360 × 640 and 412 × 915, then Try again takes a tap 48 px tall.

### CR-0046 · The stalled words are said once

- **Build:** The alert leaves the status. The status holds only the name; the alert with its two lines and Try again sit under it. Nothing moves on screen.
- **Right when:** Given the check stalls, then the page has one alert with the two lines, and it is not inside the Loading status.

### CR-0049 · No network on a new phone: the no-internet screen

- **Build:** It shows the no-internet screen of CR-0002: the picture, “Could not connect to the internet.”, “Check your network, then try again.” and Try again. With the network back, Try again brings the welcome with all its ways.
- **Right when:** Given no saved sign-in and no network, then after the 4 s check the no-internet screen shows; Try again with the network shows the welcome.

### CR-0182 · A new GoServe is here: for an app that is too old to order with

- **Build:** One page with one button, Update. It opens the App Store or Google Play. It shows only when the old app can no longer place an order, never for a small update. The running order can still be seen.
- **Right when:** Raise the lowest allowed version on the test server: the old app shows this page, and Update opens the right shop. The TWA never shows it: it updates itself.

## 002 · The welcome

### CR-0051 · The welcome that makes you hungry: the kitchen reel, photos set in the admin app

- **A later rule goes first:** The two lines of words under the title are those of CR-0188.
- **Build:** The middle of the screen becomes the kitchen photos (option A, chosen by the owner on 22 Dec): 4 photos by default (tadka, roti on the flame, dal poured into the tray, the packed tray), 3.2 s each, a 0.7 s soft change and a slow push-in (1.00 to 1.08), two caption lines and thin bars at the photo's foot, the running one yellow. The thali drawing leaves the welcome. Reduce motion: the first photo, still. Under 170 px of room the photo keeps one caption line.
- **Right when:** The photos start to change when the opening has ended; a photo changes every 3.2 s; with reduce motion one still photo shows; at 360 × 640 the photo is at least 240 px tall and the button is on screen; a photo changed in admin shows on a phone at its next open.
- **While it loads:** Photo 1 ships inside the app, so the welcome never waits for it. The others load after the welcome shows; a photo that has not arrived is skipped until it has.

### CR-0052 · Only Continue with mobile, with the test code until SMS is ready

- **Build:** Google gets an admin switch like the other two. Defaults for the customer app: Mobile on, Email off, Google off. The welcome shows only the ways that are on. Mobile uses the test code 123456 until an SMS sender is set (the server already supports this). If no way is ready at all, the welcome shows Google so no one is locked out. On the code step the words say that no SMS is sent (card on SCREEN-004). With one way on, “Other ways to sign in” is not shown (card on SCREEN-003).
- **Right when:** Given the defaults, the welcome shows only Continue with mobile; any 10 digit number with 123456 signs in; switching Google on in admin brings it back without a new build.

### CR-0188 · The welcome: no promise in minutes, and 18 or older

- **Build:** Hot meals, brought to your door. I am 18 or older and I agree to Terms and Privacy. The minutes stay where they are true: on the running order.
- **Right when:** No fixed number of minutes in the app's own words, in the two shops, or on the website.

## 003, 004 · The number and the code

### CR-0065 · +91 sits in the field

- **Build:** “+91” is fixed at the start of the field. Nothing sits at its end: a wrong digit is erased with the keypad's delete key, as today.
- **Right when:** Given 3 typed digits, the keypad's delete key removes the digits and never “+91”. “+91” cannot be edited. No X shows in the field, empty or full.

### CR-0066 · When SMS goes live: the code fills itself, and a call is the way out

- **A later rule goes first:** How the code fills in on each phone: CR-0181.
- **Build:** The SMS is written so Android can fill the code after one Allow tap. The page is tidied: Change sits beside the number it changes. Under the boxes only one centred thing shows at a time: first the 30 second wait, then one bar in two equal halves, Resend code and Get a call.
- **Right when:** Given an SMS in the agreed form on Android Chrome, the six boxes fill with no typing. Given no SMS after 30 s, the bar takes the place of the waiting line and nothing else moves. A tap on either half starts the 30 s again. Each half is 52 px tall.

### CR-0181 · The 6 digit code fills in, the way each phone allows it

- **Build:** iPhone: the code stands above the keyboard, one tap. Android: Google asks once, Allow, and the code is in. If neither comes, you type it. We never ask for the permission to read messages.
- **Right when:** The SMS ends with the words both phones understand. No SMS permission in the Android file: Google refuses it for an app like ours.

## 005, 006 · Email and password (asleep: the server switch is off)

### CR-0148 · Email and password in the new look, asleep until you switch Email on

- **Build:** Both follow the step for the number (003): title on the green, the photo, the field at the thumb, one bar: Other ways left, Continue right. The password step says for which email it is, with Change beside it. Three cases have their words: an email that is not complete, an email that signs in with Google, and a wrong password.
- **Right when:** With Email off nobody sees them. With Email on they look like 003 and 004. A new email sets a password of 8 characters or more; a known one types it.

## 007 · Get order alerts

### CR-0067 · Get order alerts stays before the menu, asked once, with one sample alert

- **A later rule goes first:** On the iPhone: CR-0179.
- **Build:** The question stays on SCREEN-007, between the code and the place. Under the title: Whenever there is news about your order. One sample alert falls in: Your rider is at your door. Not now, Turn on. It is asked once; Not now leaves the switch in You.
- **Right when:** A new customer sees the question once. Exactly one alert card shows. After either answer it never shows again on this phone. The page never promises a number of alerts.

### CR-0179 · On the iPhone: one button, Continue

- **Build:** On the iPhone the page has one button, Continue, and Apple's question always follows. On Android it stays as you locked it: Not now, Turn on.
- **Right when:** On an iPhone no tap on this page leads past Apple's question. After Don't Allow the app goes on to the menu and never asks again by itself.

## 008 · Where does the food go?

### CR-0081 · Menu first: the map and the house line move to the bill

- **Build:** After the code: Get order alerts (once, with one sample alert), then Where does the food go? One tap on Use my location, or a search result, opens the menu at that point (unconfirmed). The bill says Confirm on the map; the map and the house line come there, then Place order. The box Where should we deliver? stays quiet while the phone is still at the held place. If the phone gives no place, today's search and map.
- **Right when:** New customer: 4 taps and 2 typed fields to the menu. No order leaves without a confirmed point and a house line. The next open at the same spot asks nothing. No kitchen reaches the place: SCREEN-011 shows at once.

### CR-0082 · The rider wears the GoServe kit: terracotta helmet and bag

- **Build:** A terracotta helmet with a peak and a terracotta bag with one light band, in one solid colour: #C17D46, which the app already has. The bike and the body stay white lines. The same drawing wherever a rider shows, in every GoServe app.
- **Right when:** On the photo's dark wall the terracotta stands out at 4 : 1 or more. The bag and the helmet are the same colour, Day and Night. The bag is never yellow.

## 011, 012 · We don't reach here yet, and the letter

### CR-0078 · “We don't reach here yet” in the menu's shape

- **Build:** Three parts, as on the menu. Top: the place, with the yellow pin, on the green top with round lower corners. Middle: the kitchen photos of the welcome (CR-0051), with “We don't reach here yet” on them. Bottom: one joined bar with an icon and one word each: Change, Tell me; with a saved address, Saved, Tell me, Change. Tell me is the filled one.
- **Right when:** At 412 × 915, 360 × 640 and 320 × 568 everything fits with 0 px to scroll. Each part of the bar is 54 px tall and at least 92 px wide. A screen reader hears the full words: “Tell me when you come here”, “Change location”, “Deliver to a saved address”. After a tap Tell me shows the busy bar and the others wait; with no network the line above the bar says so and nothing moves.

### CR-0093 · Your letter: the new shape, the GoServe pin, justgoserve.com, and words for a day without an offer

- **Build:** A white sheet on the green top. The GoServe pin in the round place, the app's own file in its own green, on white in Night. Your site is justgoserve.com, on the letter, in the shared picture and in the shared text. With an offer: “So here is my promise: the day we open in Sector 62, your first order is ₹100 off. We will message you.” Without one: “So here is my promise: the day we open in Sector 62, we will message you first.” So the promise is always there, and then the rule. One bar: Change and Share.
- **Right when:** With the offer on or off the letter has a promise before the rule. The rest of your words do not change. The whole letter shows without a scroll at 412 × 915. The old address is nowhere in the app. The letter reads the offer switch when it opens (his word, 24 Dec): on, it says ₹100 off; off, it says thank you and we will message you first. What somebody has read stays promised.

## 013 to 016 · The menu, the filter, a dish, no internet

### CR-0053 · Menu rows: words left, a big photo right, a small round Add

- **A later rule goes first:** In Night the buttons follow CR-0094.
- **Build:** On the left the name, one line of what is on the plate, and the price; on the right a 132 × 132 photo with Add as a 38 px round + on its lower corner. With a count the + becomes a counter 96 × 38 px at the same corner: minus, the count, plus. The page is white and the search field is white; yellow marks only what you add or what is marked. The Today photo on top becomes a slow moving banner with its own photo list in admin. The thali's own Add is the same round +. View bill follows CR-0072: the count and total on a line above, only “View bill ›” in the button. The top follows CR-0073.
- **Right when:** Given the menu at 412 × 915: the row photo is 132 px on the right; Add is a 38 px round + on the photo; the counter is 96 × 38 px at the same corner; each has a 48 px touch area; Add, plus, minus, minus brings the + back; in Day the page and the search field are white; Night keeps its colours.
- **At zero:** At 0 the counter turns back into the +, and the dish leaves the bill. Checked by tapping on this picture's build: Add, +, −, − brings the + back.

### CR-0073 · The top of the menu in colour

- **Build:** Day: the top is GoServe green (#45654E), from the status bar down behind the upper half of the banner, with round lower corners. Words and search field white; pin and account button yellow. Night: the same shape in the night card's colour (#1C2740); the pin, arrow, search edge, filter and account button are yellow (#FFDE59).
- **Right when:** Every word and icon is at least 4.5 : 1 on its ground, in Day and in Night. When the list scrolls, the address and search stay in place and the curve slides under them (steps on CR-0053). The phone's status bar takes the top's colour.

### CR-0074 · Today's real photo in the menu banner, from the kitchen

- **Build:** The banner has up to 6 photos. Photo 1 is today's real photo from the kitchen that serves the customer; the others are the common set from admin. Admin's set always plays: on a day with no kitchen photo it plays alone. In admin the welcome photos and the menu banner photos are two separate lists in two separate places. The kitchen app gets one step: today's photo, taken once a day; it replaces yesterday's.
- **Right when:** A change to Welcome photos never changes the menu banner, and the other way round. With no kitchen photo the banner starts with admin's first photo and nothing looks missing. The menu can be tapped before any photo has arrived.

### CR-0084 · The menu's other states in the new look

- **Build:** Closed and Coming soon: one card on the green top, and the answer at the thumb. Sold out: the stamp lies on the grey photo. Slow or offline: one yellow line under the search. Nothing matches: as today.
- **Right when:** In each state the answer sits where View bill sits. No price shows a + when it cannot be ordered. The menu can still be read when the kitchen is closed.

### CR-0085 · Filter and dish: one bar at the bottom

- **Build:** Filter: Clear and Show dishes share the bar from the start. Dish: a big photo, the close mark on it, and one bar: the counter on the left, Add on the right. The counter has no box of its own: both halves share one edge and the same corners.
- **Right when:** The dish sheet needs no scroll at 360 × 640. The counter works before Add. Clear sleeps until something is picked.

### CR-0086 · No internet, and Where should we deliver?

- **Build:** 016: Try again is the filled button, as it is the only way on. 017: one bar, Addresses and Use my location; where we do not reach, a yellow line says so and Addresses is the filled half.
- **Right when:** When we do not reach the phone's place, a yellow line says so, Use my location sleeps, and Addresses is the filled half.

### CR-0187 · About your food: who cooks it, the licence, the marks, allergies

- **Build:** One quiet line at the end of the menu: Cooked at, and the FSSAI number. A tap opens one page: the kitchen and its address, the green and the brown mark, what can cause an allergy, how to complain.
- **Right when:** Every kitchen has its own number and its own list. Without them it cannot be opened to customers.

## 009, 010 · The pin map and the address

### CR-0069 · The pin map: zoom in first, a kitchen mark you can see, a pin that stays green

- **Build:** Zoomed out past a set level, the strip asks to zoom in and Confirm sleeps. A kitchen carries the Kitchen app's mark, 44 px, with the tag “GoServe Kitchen” under it. In Night the pin and the dot under it keep their Day colours (#45654E).
- **Right when:** Zoomed out past the set level, Confirm cannot be tapped and the strip says why. Zoomed back in on a served place, it can. The mark never covers the pin, the strip or the card. In Night the pin is the same green as in Day, here and behind the address sheet.

### CR-0070 · The keyboard walks you through: Next, Done, save

- **Build:** House: the key reads Next and the cursor moves to Landmark. Landmark: the key reads Done and the keyboard closes. No spell-check, no auto-correct. A capital on each word.
- **Right when:** On Android Chrome and iPhone Safari: Next moves the cursor to Landmark, Done closes the keyboard. “gali” and “chowk” get no red line and are not changed.

### CR-0100 · The map without our credit line; Google Maps in the native app

- **Build:** The map carries no line of ours. The native app takes Google Maps, which puts its own small Google mark on the map by itself.
- **Right when:** The line goes in the same step as the map changes, not before: as long as a map from OpenStreetMap or Ola shows, its licence asks for the credit. On Google Maps nothing of ours covers the Google mark.

## 017 to 020 · Where should we deliver, blocked, your addresses, edit

### CR-0096 · Location is blocked: the saved addresses in the same card as on Your addresses

- **A later rule goes first:** In the two native apps: Open Settings in place of Try again, CR-0180.
- **Build:** The two last used addresses stand in the saved-address card of SCREEN-019: icon tile, name, Selected, two lines of address, an arrow. View all with the count is the last row of the same card. One line above says why: Location is blocked. Then the bar: Try again and Search.
- **Right when:** A row here and a row on SCREEN-019 look the same. At 360 × 640 the sheet shows both addresses and the bar without a scroll.

### CR-0180 · Location is off: Open Settings, where Try again could not work

- **Build:** In the two apps: Open Settings and Search, and the line Location is off for GoServe. In the TWA it stays Try again: a web page cannot open the settings.
- **Right when:** Say No once, open the sheet, tap Open Settings: the phone's page for GoServe opens. Switch it on, come back: the place is found without another tap.

### CR-0087 · Your addresses: the search on the green top, one bar, a clean list

- **Build:** The search stands on the green top, as on the menu. Use my location and Add new share one bar. Saved and recent places are two white cards. One address: Remove and Edit share one bar, Remove in walnut.
- **Right when:** The place that is chosen says Selected. A removed address can be brought back for 6 s, as today.

### CR-0097 · How far each place is; Night cards that stand out; Remove that can be read

- **Build:** The small tile says here for the place where you stand, and the distance for every other saved or searched place: 4.2 km. In Night the tile is dark with a clear edge, icon, name and distance are white, the chosen row is yellow. Remove has a walnut ground with white words. Rule 30 now has one exception: a list of the customer's own places. Delivery stays in minutes.
- **Right when:** The distance is a straight line from the phone, with one decimal under 10 km and none above. Under 100 m it says here. With location off, no distance shows and the tile keeps its size. Words in Night at least 9 : 1.

## 021, 022 · The bill, the ways to pay, sold out (part B)

### CR-0076 · How you pay: one line in the bill's bar, one sheet with every way

- **Build:** The boxes leave the page. The bottom bar gets one line: the way to pay on the left, with a small arrow, and the amount on the right. A tap opens one sheet, “Pay using”: the last used way first; UPI apps by name (PhonePe, Google Pay, Paytm) and any other UPI app; card, wallets, netbanking; then cash or UPI at the door. Place order keeps its words, whatever is chosen. The three UPI apps carry their own official logos (CR-0104).
- **Right when:** Each way has its own switch in admin, Payment methods; the sheet shows only what is on. With the gateway off, the sheet shows the two door ways alone. A tap on Place order with PhonePe chosen opens PhonePe at once, without a second tap. Paid: the order page says Paid online. Not paid: the order page of CR-0075. First order: Cash at the door is chosen, as today; after that, the last used way. 412 and 360 px, Day and Night.

### CR-0104 · The real logos of PhonePe, Google Pay and Paytm

- **Build:** The companies' own small logos, without a box: PhonePe's round mark from phonepe.com, the Google Pay mark from Google's own download, the word Paytm from paytm.com. In Night Paytm stands on a small white ground, because its letters are dark blue. Our own icons beside them lose their box too.
- **Right when:** The files are used as they came: no new colour, no new shape. Google Pay's mark keeps its own edge.

### CR-0088 · The bill's other states

- **Build:** The same words on the green top with the one-line Pay using. One thing at a time is filled: the thing that fixes the bill. Swap: Take it out and Swap it in share one bar. “No price yet” is gone: while the price is worked out it says Thinking…; if no answer comes, a line says so and the button says Try again.
- **Right when:** With no phone number, no price or a dish the kitchen does not make, the bottom button says what to do and Place order cannot be tapped.

### CR-0101 · Sold out: asked on the bill itself, one dish at a time

- **Build:** The bill stays sharp and in sight. Every sold-out dish is struck on it at once; the one being asked about is on yellow. A panel at the thumb shows the dish we suggest, with its photo and price, and the same two answers: Take it out, Swap it in. Above each answer stands what the bill comes to. With more than one it says 1 of 2, then 2 of 2, in the same place. After the last answer the new bill stands there, with the old total struck beside the new one, and Place order. Change on a struck line asks that one again. When nothing on the menu is like it, the right half says Pick another and opens the menu. A dish that the kitchen of a new address does not make is asked the same way.
- **Right when:** Two dishes sold out: two taps, no wait between them. The totals above the two answers are the totals the bill then shows. A suggestion is never a dish that is sold out itself. The old total goes when the order is placed. Back leaves the bill; coming back asks from where it stopped.

### CR-0102 · In Night the receipt is white paper, with the Day stamps

- **Build:** The receipt is paper, so it stays white in Night: the same white, the same words, the same stamps as in Day. Everything around it keeps its Night colours.
- **Right when:** In Night each receipt equals its Day picture. Words on the paper 12.9 : 1, muted words 8.2 : 1. No stamp has a Night colour of its own any more.

### CR-0157 · The food licence number on every receipt

- **Build:** One small line at the foot of the receipt: FSSAI and 14 digits. One field on the kitchen's details in the admin app.
- **Right when:** Every receipt shows the number of the kitchen that cooked. A kitchen without a number cannot be opened to customers.
