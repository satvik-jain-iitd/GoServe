# GoServe build: progress (kept after each stage)

Plan and self prompt: `claude/goserve-build-plan.md`. System design review and the state of its repairs: `claude/goserve-system-design-review.md`. Native parts: `claude/goserve-native-architecture.md`. Branches: `build/locked-design` in GoServe (this session) and in goserve-native (the founder's Claude Code; this session never writes there). No pull request, no CI, no deploy from this session.

**Now (25 Dec 2026, night): stages 0 to 9 are built and proved, all 24 AI parts among them. Awake since today: tomorrow's shopping (its missing pages were drawn and locked on trust, CR-0191, board page KITCHEN · 041 · tomorrow's shopping) and the order for later (CR-0147, part 7). Asleep with a reason: the photo of the packed food (wakes by itself) and asking by voice (waits for the Android kitchen app). Pushed to `build/locked-design`, head after the later order `a7886c8f`, plus one repair. After it, each in one whole run: 719 drawing checks, 1,579 Chrome tests, 274 on the iPhone engine (one known shaky test failed once and passed alone), 1,420 database tests, 1,211 unit tests, 404 function tests, and 50 stories with four apps (one failed once in the long run and passed three times after). The Chrome run reported after the shopping part (1,115) had stopped before its last four groups; the run named here is the whole one. Next: stage 10, the small pages. The native app is built by another Claude Code in goserve-native, branch `build/locked-design`; its first prompt: `claude/goserve-native-claude-code-prompt-1.md`. Tests, load and speed: `claude/goserve-qa-and-load-report.md`. The three platforms: `claude/goserve-three-platforms.md`.**

**Stop point (his order, 24 Dec, night):** after Web 11 and the shells everything is pushed, he is told, and this session touches nothing native. Claude Code reviews all of it; when it passes he has it merged.

| Stage | State | Commits | Proved here | Not proved here |
|---|---|---|---|---|
| Web 0 · Base | done: 690178ea + 1cbb9fac + b841882c, the gate that compares each screen with its drawing | c8bb1ec8 | the gate itself | |
| Web 1 · The look | done with stage 2 | ca052dd8 | | |
| Web 2 · Opening to the menu | done: the way in, map, addresses | ca052dd8, 511bd67c, 3f53563c, efe77dba | gate at 0 differences, 21 trouble cases | real SMS, real phones |
| Web 3 · Menu and bill | done: menu, dish, filter, About your food, the bill, how you pay, sold out | a5b64015, 2339de95, 8ce453c1 to 2a02ee94 | gate at 0 differences in 213 checks, every approved picture laid over the app's; two new stories with four apps; every old browser test sorted | real payment keys, UPI apps on a phone |
| Server repairs (design team) | done, except what belongs to a later stage: see the review page | ffdcbfc8 to 72ed7c31 | 1,315 database tests, 403 function tests, 26 stories with four apps, 300 orders a minute | real gateway keys, live settings |
| Web 4 · The order and after | done: the live order, its end, stars, words and photo, History, You, Your data | 53bf36da to 873c0923 | 287 drawings at 0 unexplained differences; whole browser run in Chrome's engine (1,957) and the iPhone's (248 and 48); 1,336 database tests; 28 stories with four apps | the owner's side of a complaint (stage 7) |
| Web 5 · Kitchen | done: New, Cooking, Today, the no with its reason, the rider's code, cash, what customers said | e1a075dd to 78a6fea6 | 58 kitchen drawings (345 in all) at 0 unexplained differences; 29 new behaviour tests; every browser test that opens the kitchen; 1,342 database tests (the one that failed, a missing right on a new column, was mended and run again with its group, not the whole set); 24 stories with four apps (two failed first, were mended and passed) | the other stories with four apps and the whole browser run (both come with the full suite), the owner's yes to the photo on his screen (stage 7), a real phone's ring (stage 8) |
| Web 6 · Rider | done: his place page, pick up with codes, the trip, the door, collect, could not deliver, Today, his stars, past days, Me | 1e946ab2 to 4a3fd3f5 | 79 rider drawings at 0 unexplained differences, and the kitchen's again; 25 new behaviour tests; 1,149 unit tests; the old rider tests moved to the new look; the iPhone engine's tests (19 on the old look failed, were moved and run again); 1,348 database tests (one failed, the privacy list, was mended and run again with its group, not the whole set); every story with four apps, five of them new | the whole browser run in Chrome's engine and the customer's drawings after this stage (both come with the full suite); a real phone's place with the app closed (Android shell); the real UPI QR (a sample picture stands in the tests) |
| Web 7 · Admin | done: Orders with what needs him, one order, cancel, money back, the city, a kitchen with its place and reach, menu and dishes, people, numbers, all settings, photos, Is everything working, simulator | c62a20ce to fee184c6 | 160 admin drawings at 0 unexplained differences, and the kitchen's, rider's and customer's again (586 in all); 28 new behaviour tests; about thirty old admin files replaced; 1,156 unit tests; 1,359 database tests; 402 function tests; the whole browser run in Chrome's engine (1,549 passed, 4 failed: one wrote an amount the old way and is mended, three passed when run again alone) and the iPhone's (275, one of them only on the second try); 45 stories with four apps, six of them new (one failed on a word of the old look and is mended, one passed on the second try) | the yellow row of missed orders, plates left over and the seats of the models (stage 9); a real UPI app; map pictures (a grey ground stands in the tests) |
| Web 8 · Notifications | done for the server and the web: every alert of the list, its words as drawn, one small sign for each app, Ask me how it was, Tell me when it is back, Set up this phone, she is coming | 3cce00c1 to f6a66c03 | 9 new drawings at 0 unexplained differences and all others again (594 checks in all); 10 new behaviour tests; 1,170 unit tests; 1,371 database tests; the whole browser run in Chrome's engine (all passed but one, which was mended and run again) and the iPhone's (275); all 46 stories with four apps, one of them new (one ran out of memory and passed when run again) | what the phone draws by itself with the app closed: the full page over the lock screen, the live cards, the kitchen's always-there line, the bubble (Android shells); real messages through Google; the button for We deliver there now (stage 9) |
| Web 9 · AI parts (all 24, his order) | kitchen, admin and rider parts done: the day ahead, the next pot, what is left, orders we missed, where to open next, advice on a dish, how it is cooked, riders by hour, the wrong pin, the risk line, who decides. Built and awake: shopping list 10 (CR-0191), the later order 7. Asleep but built: voice 8, bag photo 12. The morning brief was looked over on 25 Dec (decision 108) | 895c78be to 062db501 | all 226 admin, 160 kitchen and rider and 292 customer drawings match, known differences listed; 2,836 unit tests; 1,389 database tests with the AI files on; Chrome run and iPhone engine run, one test each failed under load and passed when repeated (see below); 47 stories with four apps, one failed once and passed twice after | real orders: no guess has met a real day yet |
| Web 10 · Small pages | done: Privacy and Terms on one screen each, their full texts, Cancelling and refunds, Delivery, Contact and complaints (as a page and in the app, from You), Get GoServe for Android, iPhone and laptop, the bare address opens the customer app | ec417139 | 31 drawings at 0 unexplained differences (733 checks in all); every drawing there is now stands in a check or has its reason; 17 unit tests, 26 browser tests in Chrome's engine and 3 in the iPhone's; the code to scan was read back by a QR reader | a real iPhone adding the icon from Get GoServe; the nine facts only the owner knows (the build prints them); a lawyer's reading of the texts |
| Web 11 · The whole city, four apps at once | not started | | | |
| Customer shell: Java to Kotlin, with repairs | not started | | | |
| Kitchen, rider, admin Android apps (WebView screens, native bells) | designed | | | |
| QA team, then the test suite behind one button | done; the old browser tests are sorted (about 2,000 in Chrome's engine, 310 in the iPhone's) | cfa5248c to 51dff5bc | each part of the suite alone | the button on GitHub |
| Load, speed, AI agents that try the app | done: see the report. No penetration test (his decision, 24 Dec) | 72ed7c31, 51dff5bc | 10 to 300 orders a minute, cheap phone on a slow line | the live server, real networks |
| **STOP: push, tell him, full review by Claude Code, merge on his word** | | | | |
| Android native (React Native, Kotlin where the phone needs it), then iPhone | the founder has the customer app built by his own Claude Code since 24 Dec, screens up to the bill only; the rest waits for the stop above | | | |

## Deviations from the locked design

Each line: screen, card, what is different, why, what he should look at.

- Rider, the customer's code · CR-0121 · the line says "Ask the customer", not "Ask her": the app does not know who opens the door.
- 009, 010 · CR-0100 · the web app's map keeps the small credit line that the pictures do not show. The licence of today's map asks for it; it goes on the day the map is Google's. Known before the build. The same line stands on the admin's map (ad-061, CR-0131).
- Admin · CR-0172 · "We fixed it" (025) can be sent by the server, but no page of the admin app is drawn for writing it. Nothing is built for the screen; the drawing is missing.
- 010, We deliver there now · CR-0165 · the server's part is built and proved; the admin's button stands on the page of a place (ai-a-next) when a kitchen now reaches the people who wait there.
- Admin, one kitchen's form · CR-0130, CR-0171 · ad-058 and ad-060 were drawn before the food licence; the form has the field as in so-058l.

- Admin, Orders we missed and a place · CR-0143 · the drawing says 3 to 9 orders a day for its sample; the rule counts three looks as one ask and says 2 to 6.
- Admin, Yesterday · CR-0143 · the drawing ends with what is new; the page keeps Is it working? and the kitchens below it.
- Admin, a seat · CR-0146 · drawn for the choice of a rider. A model cannot be judged there, because nobody knows how the rider it did not get would have done. The page works for the promised minutes.
- Admin, Who decides · CR-0146 · with more than one kitchen he picks the kitchen first; no page is drawn for that. The card says all nine are The rule on day one; the promised minutes already say A model watches, because that calculation runs from the start.
- Kitchen, Today · CR-0139 · no second Open at the top: a later drawing took it away.
- Privacy, the short page · CR-0155, CR-0189 · the row Your orders and bills says "Bills: 8 financial years". The drawing had a yellow mark there ("How long: the lawyer says"); the full text of CR-0189 gives the answer.
- Privacy and Terms, the short pages · CR-0189 · one row more at the end, The full text, as the card says. It is not in the drawings of 076 and 077.
- You · CR-0189 · one row more, Contact and complaints, under Your data. The drawings of You are older than the card. Without the row the page is the drawing to the pixel; the check proves both.
- Get GoServe · CR-0152, CR-0188 · the line under the title says "Hot meals, brought to your door". The drawing still had the line with 20 mins; CR-0188, a day later, takes every number of minutes off the web.
- A full text · CR-0189 · the drawing showed four sample parts. The page has the owner's whole document, its opening sentence between the card and part 1, and its tables as tables.
- Cancelling and refunds, Delivery · CR-0189 · no drawing. Built in the look of the full text.

## Decided while building

Each line also goes into the final check, first tab, last table: https://claude.ai/artifact/6wJHV5Wmv18dYEeJznAEVJ (project `30128237-03e7-46ec-90d9-0eee020dc2d5`, first tab's body `8409dbe3-689d`, The walk `170d9d9d-7a56`, Before going live `7f3ff8cb-fb35`).

1. Menu: the old line "Open till ..." is gone, because no drawing has it. When the kitchen is closed, the line names the opening time if it is known.
2. Menu: a veg and a non-veg thali each have a row. When the kitchen is closed, the thali stands after the other rows.
3. The non-veg mark is walnut brown, in Day and Night, like all our warnings.
4. "Most ordered" shows only from 10 delivered orders on, and never for the thali.
5. All saved addresses are shown; an old address without a house line is asked for it once.
6. No opening film after our own reload (a new version of the app).
7. Kitchen: an order that nobody answers closes the kitchen. The cook opens it again with one tap.
8. After an outage nothing is ended or taken from anybody for 3 minutes.
9. A rider who gave no sign at all for 3 minutes loses the delivery, only if another rider is free. Without a second rider he keeps it and the admin sees it after 2 minutes.
10. An online order that is not paid ends after 15 minutes. Money that still comes later goes back by itself.
11. Money of another amount than the bill pays nothing; a person looks.
12. Late orders make no coupon.
13. A cancel at the door says "We cancelled your order" and "It could not be handed over."
14. The number of an order is its first four characters.
15. A kitchen that only has a browser is not watched for silence; Admin shows that it has no phone that rings.
16. Bill numbers are GS, the year and seven digits. Deleting an account keeps the bills, without the person.
17. At most two cash orders at once; the third waits. The same bag again within 3 minutes is the same order.
18. Sign-in codes have ceilings for a login, an address and the whole day (1,500). The fixed test code works only for listed numbers.
19. When a ring is over, a browser says "No order waits. Nothing to do.", because a browser must show something.
20. The rider is asked for alerts when he goes online, the owner at his first tap.
21. The recording of screens on the test build is off, because our privacy text says so.
22. The whole browser suite no longer runs at every change, only from the button; the locked design runs at every change. The two nightly suites no longer start by themselves.
23. The customer's page shows the logo before the code has come; the opening film goes on from it. The film itself is unchanged.
24. The logo's file is now webp, the same picture pixel for pixel.

25. The kitchen closing under a full bag keeps the bag; the bill says when it opens.
26. When every dish of the bill is taken out, the button says "See the menu ›".
27. A dish that was taken out stays out if it comes back into stock, until the customer taps Change.
28. A suggestion for a sold-out dish is never given twice and never one that is on the bill already.
29. "Last used" stands in Pay using only when paying online is possible. If the ways to pay cannot be read, the line says "At the door".
30. The switch "Card in the app" covers card, wallets and netbanking together.
31. The bill's title is 22 px, like every title with a way back; the note folds back when it is empty.
32. An hour without minutes is said as "11 am".
33. Under 100 m every place of his own says "here"; the arrow stands only on the nearest one.
34. The last welcome photo says "Hot at your door", without minutes (CR-0188).
35. A customer whose place is known, and whose kitchen cannot be read, sees the no-internet page, not "Where does the food go?".
36. The accepted pictures of the old look are gone; the locked design is the only measure of a screen. A new check names every approved drawing that no test looks at.
37. What a customer liked or missed about the rider in the middle: Come faster, More polite, More careful, Find me easily, Neat and clean.
38. "Share feedback" on a cancelled order opens Help us improve, because there was no meal to rate.
39. Money back says "to your UPI" only when a person sent it there, else "back to where you paid from".
40. One photo for a bad meal. The place and time the camera wrote into the file stay on his phone.
41. You: the build number, the line under Order alerts and the second Sign out are gone, because no drawing has them. The Google Form for feedback is gone too.
42. A rider's place older than a minute says "updated N min ago" to the customer. The food licence line stands on every bill when it is known.
43. Kitchen: only a dish that the kitchen itself switched off comes back in the morning. What the admin took off stays off. (Replaced by 65.)
44. Kitchen: Busy adds 15 minutes for one hour, to the time customers see and to the promise of new orders. Orders already placed keep their promise.
45. Kitchen: the slip in its last minute says "1 min left", then "Now", then "N min late".
46. Kitchen: the rider "is here" under 100 m; a place older than 10 minutes says only that he is coming.
47. Kitchen: in What customers said, a long number in a customer's words is taken out before the cook reads them.
48. Kitchen: a phone where alerts are blocked is told where to allow them, without a button that cannot help.
49. Kitchen: the page reads Open, Busy or Closed again every minute, so two phones of one kitchen agree.
50. Kitchen: outside the opening hours Today says "Customers can order from 8:00 am."
51. The Google mark on the staff doors keeps its white ground, which the drawing leaves out: Google asks for it.
52. Rider: "1 packet in the bag" when the packet in his hand is the only one.
53. Rider: an order cancelled before pick-up says "Leave the food at the kitchen"; after pick-up "Take the food back to the kitchen".
54. Rider: Sign out asks first, as in the kitchen app.
55. Rider: his stars change at 6 in the morning, never on the same day, so he cannot tell who gave them. A low one shows only its reason; its words are the admin's.
56. Rider: the six digits are shown in two groups of three, so they are read out without a mistake.
57. Rider: with codes switched off, Kitchen ko call and Kitchen ka raasta stand as links under the slip, because Picked up takes the foot.
58. Rider: why he could not deliver is kept for the admin. The customer reads only "It could not be handed over."
59. Rider: places older than 30 days are deleted every night.
60. Kitchen: the green or brown veg mark stands before each dish on the cook's slips (CR-0190).
61. Admin: a call from an order's page takes the order off Needs you, because the call is the answer it waited for.
62. Admin: money not collected has the button It was paid, then Cash or UPI. It is not drawn; without it the card could never be answered.
63. Admin: a kitchen that is removed closes at once. Its staff keep their door until its last order and its cash are done.
64. Admin: the reason he picks for a cancel reaches the customer as a full sentence.
65. Admin: whoever turns a dish off, it is back the next day, as the approved dish page says. This replaces the earlier rule that a dish the admin took off stays off. To take one away for good there is Delete.
66. Admin: the reach moves in steps of half a kilometre, from 0.5 to 10 km.
67. Admin: on time means at most 10 minutes after the promised time, as in the morning message.
68. Admin: an order that moved on leaves Needs you at once; the clock closes the alarm itself within a minute.
69. Admin: his UPI ID field is never sent to the server. The order only keeps that the money went back by hand.
70. Admin: a new kitchen's map goes to where the phone stands when the phone already allows it. It never asks.
71. The open pages /ops/ and /health/ are gone. Is everything working? in the Admin app takes their place.
72. An amount over a thousand has its comma on every screen and in every message: ₹1,840.
73. Set up this phone shows only in our installed app, and only while something is left. Later: not again on that day. The bubble over the map is never counted as missing.
74. Kitchen: Open rings the cook's phone once only when the kitchen was closed before, not on the way back from Busy. Never over a real order, and at most ten tests in ten minutes.
75. Ask me how it was stands on You only while Order alerts is on, because without alerts nothing is asked.
76. A sold-out dish: if the phone does not allow alerts, the line under the dish says "Allow alerts first." and nothing is promised.
77. We deliver there now: the longest wait first, ten people a day for each pin code, between 10 in the morning and 9 at night, and only if a kitchen really reaches that person's own place.
78. Customers cannot order: three failed orders in a row, or a clock that stood still for 3 minutes. It sounds again every 5 minutes, at most 12 times, until the owner opens Is everything working?.
79. A bad meal: the owner's line first says "2 stars for the food" and changes to "2 stars: not fresh" without a sound when the customer has said why.
80. "Asha is coming. Wait here." takes the place of "Asha was told at 7:40 pm" under At the door.
81. Money that goes back through the gateway is announced as "Your money comes back", with the days; only money sent by hand says "Your money is back".

82. Too far counts as a missed order from the look; a closed kitchen from Tell me; the rest from the bill on. Tries within half an hour are one, and who ordered soon after was not lost.
83. Who switched off Learn from my orders leaves no line of a missed order and is left out of the guesses.
84. On a festival day nothing is guessed.
85. Our list of pin codes is old and lacks many, for example 201301. There the middle of those who asked stands on the map, rounded to about a kilometre.
86. We deliver there now shows on a place only when a kitchen reaches the people who wait.
87. A dish is liked with 4 or 5 stars. Below that it is blamed only when the customer pointed at it, or pointed at none.
88. A price that was just changed gets no new advice until it can be judged.
89. A spot takes the pin's place only for the rider, only within 1 km, and only after the admin's yes. The customer's own pin never changes.
90. A just placed order shows no rider row and no What happened yet, as drawn.
91. A model for the promised minutes decides after 200 orders, 14 days and 60 of 100, and only with the admin's yes in that kitchen. With too few orders at that hour the rule decides.
92. No outside AI service is used by what is built so far, and no key is needed.
93. The photo of the packed food wakes by itself in a kitchen when at least 5 customers in four weeks, and 1 order in 20, said Wrong or missing. What the admin set comes first. It is asked after Ready, never before. It is deleted after 30 days.
94. Kitchen: tomorrow's shopping is awake since 25 Dec: you had its missing pages drawn and locked on trust (CR-0191). It learns from the recipes, or from what was bought in the last seven days.
95. Asking by voice has a row on Today, which is not drawn. It wakes only in our installed kitchen app: the bridge says hear=1 and answers `hear` with the words. The Android shell must build that.
96. Kitchen, shopping: when neither a recipe nor enough buys say how much, the thing stands under You decide how much, with what is in the store. Nothing is guessed. That group is not drawn.
97. Kitchen, shopping: a count is good for two days. After that the thing stands under Count these first.
98. Kitchen, shopping: a thing that is removed keeps its counts and purchases, so the list knows it again when it comes back.
99. Kitchen, shopping: the same purchase tapped twice within two minutes is one purchase.
100. An order for later is awake (CR-0147, part 7): the server holds it. The customer picks the first half hour with room, 45 to 90 minutes from now; a half hour takes 8 orders.
101. Later order: nothing is chosen for the customer. The bill opens on Now; the later time is his tap. The drawing shows it after the tap.
102. Later order: the bill offers it when riders are short for the orders that wait, and also when the cook has tapped Busy. The card says The kitchen is busy right now.
103. Later order: the promise is the end of the chosen half hour. The cook hears of it at once and reads when to start; the rider is looked for at Ready, as for every order.
104. Later order: the cook's line Start at ... stays on the slip in Cooking until Start is tapped. Only New is drawn.
105. Later order: the limit of one offer a day for each customer is not kept. The card is a choice on his own bill, not a message.
106. Later order: after 10:45 at night in India no later half hour is offered, because none ends before midnight.
107. Later order: it is late only after the half hour the customer chose. The owner's alarm, Numbers and the morning line all count it so.
108. The morning brief is two things in this app: the line at 8 in the morning (NOTN-022) and the page Yesterday under Numbers (CR-0143). The long brief page of the native plan is not built, as CR-0143 says; a second, idle morning job of the copied files is taken away.
109. Small pages: the build writes them from three files in `app/src/legal`: the facts of the company, the texts, the pages. What only the owner knows stands in one place (`facts.ts`); while a fact is empty the page shows the yellow mark as drawn, and every build prints the list of what is still to fill.
110. The full texts are the owner's document word for word, with one line left out: the document says a company named OpenRouter helps to choose the rider. The app chooses the rider itself and sends nothing there, so the page does not say it.
111. Contact and complaints is built exactly as drawn, as a page and in the app: one row under Not settled? (the Consumer Helpline). The document names two more places; they stand where they belong, on Terms (Food Safety Connect) and Privacy (the Data Protection Board).
112. In the app, Call support on Contact and complaints calls the number the admin set. With no number set the row stands without a number to tap. The plain page shows a number only when it is written in the facts.
113. Get GoServe looks at the phone itself: an iPhone gets the three taps (and Order here | App Store from the day the App Store address is written in the facts), an Android phone gets Order here | Google Play, everything else the page with the code to scan. A narrow laptop window gets one column.
114. The code to scan is made in the page by 80 lines of our own, with no library and no other site. It holds the page's own address. Three codes were read back with a QR reader; the unit test keeps their fingerprints.
115. The bare address: its own small page sends on to the customer app and keeps what came after the address. No rule on the server. The story page and its tests are gone (CR-0151). An address that is no page of ours opens the customer app too.
116. The arrow on a small page goes back to where the person came from if that was GoServe, else it opens the customer app.
117. An iPhone in Safari cannot show alerts. Turn on alerts opens Get GoServe there first. The icon added from that page is told to open the app, not the page (CR-0152); only a real iPhone can prove it.
118. The address `/privacy/#delete`, which Google Play has had since the first privacy page, still lands on the row Delete your account. The part Your choices has its own address, `#choices`.
119. Each part of a short page has its own address (`#keep`, `#choices`, `#cancel`, `#money-back` ...), and each part of a full text too (`#part-1` ...), as CR-0155 and CR-0156 ask.
120. Old lines that the new Privacy text no longer has: the counting tool of the test build, the block on Google sign-in data, and where photos of a report are kept. They are on the list for the lawyer below.
121. 41 style rules that nothing used any more were taken out (the old ticket, the old order sheet, the old receipt).

## Found by checking again (24 Dec, evening)

Seven approved drawings stood in no check, and three of them hid a fault: the welcome's two lines (CR-0188), the line when alerts did not turn on, and the six digits of the code (they must be 22 px and bold). Laying every approved picture over the app's own then showed three small ones: the list 16 px too low under a closed kitchen, the pay sheet 4 px too low, the search mark yellow at Night. All are repaired. Root cause: I checked what I had listed, and the list was made by hand. Now the list is made by a test.

Open, watched: in one of nine runs with four apps the function that sends alerts answered 502 once. The server's next round (15 s) delivered the alert, so nobody missed anything. The cause was not written down anywhere; since 2a02ee94 it is.

## Found by checking again (25 Dec, shopping)

- Back on the phone closed the whole shopping at once on the first day, not only What you buy; the behaviour test found it.
- On a short phone the strip See below of the page under a sheet lay over the sheet's own field; the drawing found it. The cause was older (a sheet over a page that is itself a dialog) and is mended for every app.

## Found by checking again (25 Dec, kitchen)

- The new-order bar was missing on Today; the behaviour test found it.
- A dish switched off said "Not on the menu" instead of "Sold out today. Back tomorrow." until the page was opened again; the story with four apps found it.
- A rider without a name was called "The"; an older test found it.
- See below stood over What customers said, because the page did not say that it covers the one under it; the drawing found it.

## Found by checking again (25 Dec, rider)

- Two things of the kitchen were overlooked in stage 5 and are built now: the veg mark on the slips (CR-0190) and the words "No stars yet" (CR-0114). Root cause: only the kitchen's own drawings were read, not the ones filed under phones.
- The page Your location promises that places are deleted after 30 days, and no job did it. Now the nightly tidying does, with a test.
- The rider's own words about a failed delivery were missing from the list of personal data that goes with an account; the privacy test found it. The words themselves were already wiped.

## Found by checking again (25 Dec, admin)

- The staff of a kitchen that left lost their door a moment too early, before the rider had handed over the cash. The story with four apps found it: how an order was paid is written just after Delivered.
- A cancelled order stood under Needs you for up to a minute more. The same story found it.
- The banner page asked the server for something that does not exist; the release check found it.
- Two of the admin's button rules changed the letter size on the kitchen's and the rider's small phones; their drawings found it. The rules now hold for the admin only.

## Found by checking again (25 Dec, notifications)

- Three sentences on the phone were not the drawn ones: the reason of a no was too long, the paid one began with "Sorry", and the money line had another title. Root cause: the words were compared by eye. Now a test compares every sentence of the drawings with what the server can send.
- The alert of yesterday named the page Numbers, but the admin app stayed on Orders. It opens the page now.
- My new kitchen page broke the kitchen's door when it was opened; the drawing's own check found it at once, before anything was committed.

## Found by checking again (25 Dec, AI parts)

- The copied server files broke every photo upload, took the rider's own yes about his place away and stopped a kitchen from being deleted. The whole database run with these files on found it. Root cause: they were written for the native app's view of the server. `supabase/ai/090_fits_in.sql` and two left-out files repair it. Lay them only with `scripts/ai_sql.sh`.
- The test server had the native files laid on earlier. Not checked here: whether it has the same three faults now.
- Shaky under load, watched: quote-on-menu Q3 (Chrome; 12 of 12 later), We do not deliver here (iPhone engine; failed 2 of 6, always as the first test after a cold start), the rider reads his code (four apps; 2 of 2 later).

## Found by checking again (25 Dec, small pages)

- Taking the story page out of the build changed the name of the app's code file from main to index. One old test holds that file back by its name to see the logo wait; it failed in the whole Chrome run. The name is main again. Root cause: the build named the file after the list of pages, and the list had become one page.
- Four old tests still read the old Privacy, Terms and Get pages: they were moved to the new pages, none was dropped without a new one in its place.
- The wording test caught the drawn line "in 20 mins" on Get GoServe: a later card (CR-0188) forbids it. The page follows the later card.

## For the lawyer and for the owner, before the first live day (small pages)

- The nine facts: the day the texts start, CIN, GSTIN, FSSAI number of GoServe, registered address, grievance officer (name, title, phone, email), SMS company, support phone, and the App Store address when there is one. One file: `app/src/legal/facts.ts`.
- The Privacy text does not name two helpers the server can use: Telegram (alerts to our own team, only if its key is set) and the counting tool of the test build (never on the live one). A lawyer should say whether Telegram belongs in the list.
- Google's check of the sign-in screen used to find a block "Google sign-in data" on the Privacy page. The new text says it in general words (parts 4 and 5). If Google asks again, one sentence must be added to the owner's document.
- Google's check also looked at the bare address for a line on what GoServe does and for links to the two pages. The bare address now opens the app (CR-0151); the page to name there is `/get/` or `/privacy/`.

## Later (ideas that are not in the design)

- Stop all orders with one switch. The server can do it, no page is drawn, so nothing is built.

## 26 Dec 2026: stopped early on the owner's word (little usage left)

- Stage 10 is pushed (`ec417139`). On that build: locked gate 733 of 733. The whole Chrome run and the iPhone-engine run were stopped half way; the four-app city run was not run for stage 10. `ops/prompts/WEB-TEST-PROMPT.md` runs them all.
- Android, written and pushed, NEVER compiled or run (his word: no testing): the customer shell in Kotlin (`9bf7f9f7`), the kitchen, rider and admin apps from the same shell (`3e18bd67`), the alert read from the field `m` the server really sends (`a14887f0`), the Firebase file with all four apps (`30321142`).
- Next, in this order: 1. `ops/android/customer/ANTIGRAVITY-PROMPT.md` (first compile). 2. `ops/prompts/WEB-TEST-PROMPT.md`. 3. `ops/prompts/UAT-GO-LIVE.md` (the owner, real phones). 4. `ops/prompts/NATIVE-PROMPT.md` in goserve-native.
- Not built: stage 11 (the whole city, four apps at once, as its own stage), each app's own lazily loaded code, the bubble over the rider's map (018), the live cards 001/002, the trip card 017, the line 014, WebOTP with the real SMS sender, the UAT table of what was decided while building.
- This file is a copy of the Project doc `claude/goserve-build-progress.md`, which is older: it ends before stage 10.
