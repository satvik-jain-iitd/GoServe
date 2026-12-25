# GoServe: end-to-end user testing and the go-live checklist

For the owner and anyone who helps him. Do it on real phones, on the test server first (`goserve-dev`), with four people or four phones: a customer, a cook, a rider, the admin. Tick a box only when you saw it yourself.

How to write a problem down: screen, what you did, what you expected, what happened, a screenshot.

## Part 1. Journeys (one whole story each, all four apps open)

### J1. The normal order, paid at the door
- [ ] Customer: open the app for the first time. The logo, then the welcome photos, then Continue with mobile.
- [ ] Enter the number, the 6 digit code. The name is asked once.
- [ ] Set the address: Use my location, move the pin, add the house number. "We deliver here".
- [ ] The menu shows today's dishes with prices. Open a dish. Add two different dishes.
- [ ] View bill: each dish, the delivery charge, the total. Nothing appears that was not shown before.
- [ ] Choose cash at the door. Place the order.
- [ ] Kitchen phone, app CLOSED and phone LOCKED: it rings loudly within 10 seconds and shows the order over the lock screen.
- [ ] Cook taps Accept. Customer sees Accepted and the minutes.
- [ ] Cook taps Start, then Ready. Customer sees Cooking, then Ready.
- [ ] Rider phone, app closed: it rings for the delivery. Rider accepts.
- [ ] Rider at the kitchen: the code is asked and matches. Picked up.
- [ ] Customer sees On the way and the rider moving on the map.
- [ ] Rider taps I am at the door. Customer's phone says the rider is at the door.
- [ ] Customer tells the door code. Rider collects cash. Delivered.
- [ ] Customer is asked how it was: stars for food and rider, a word, a photo.
- [ ] Admin: the order shows in Orders with every step and time. Numbers count it.
- [ ] Kitchen Today and Rider Today count it; the rider's cash to hand over is right.

### J2. Paid online (needs the payment keys of the test mode)
- [ ] Pay online on the bill. The payment page opens, pay with a test method.
- [ ] The order is placed once, not twice. The bill says Paid.
- [ ] Rider's last button says Delivered, not Collect.

### J3. Customer cancels in time
- [ ] Place an order. Before the cook taps Start, cancel with one tap. Nothing is owed.
- [ ] Kitchen: the slip goes and the bell stops. Admin sees who cancelled and when.
- [ ] Paid online: the money back shows as started.

### J4. Kitchen says no
- [ ] Cook taps No with a reason. Customer reads a true sentence and owes nothing.
- [ ] Kitchen does not answer for 10 minutes: the order ends by itself, the customer is told.

### J5. A dish is sold out
- [ ] Cook marks a dish sold out. The customer's menu shows it grey at once.
- [ ] Customer taps Tell me when it is back; when the cook brings it back, the customer is told.

### J6. Could not deliver
- [ ] Rider at the door, nobody comes: Could not deliver, with a reason. Customer and admin see it.

### J7. Something wrong with the food
- [ ] Customer, History, the order: report a problem with a photo. A complaint number comes.
- [ ] Admin sees it, calls, gives money back. Customer sees the money back.

### J8. Order for later
- [ ] Make the kitchen Busy. The customer's bill offers a later half hour. Choose it.
- [ ] Kitchen slip says "For <time>" and when to start. It is not counted late before that half hour ends.

### J9. Where we do not deliver
- [ ] Set an address far away. "We do not deliver here yet". Ask to be told. Admin sees the place under Where to open next.

### J10. The kitchen's day
- [ ] Morning line at 8. Open the kitchen, the day ahead, the next pot.
- [ ] Tomorrow's shopping: add a thing, count what is there, the list, mark bought with the price.
- [ ] Close the kitchen: what is left, cash counted.

### J11. Account
- [ ] You: change the name, switch Night and Day, turn alerts off and on.
- [ ] Your data: switch Learn from my orders off and on.
- [ ] Contact and complaints opens; Call support calls the right number.
- [ ] Sign out, sign in again: addresses and history are there.
- [ ] Delete my account: name, number and addresses are gone; signing in again starts fresh.

## Part 2. Every feature, by app

### Customer
- [ ] Welcome, sign-in by mobile, code fills itself from the SMS (Android)
- [ ] Location ask: allow, deny, deny twice then settings
- [ ] Address: search, pin on the map, saved addresses, edit, remove
- [ ] Menu: filter Veg, Most ordered, About your food (licence number, allergies)
- [ ] Bill: delivery charge, cash fee if any, note for the kitchen, ways to pay
- [ ] Live order: every step, minutes, late line, call the kitchen / the rider by stage
- [ ] Live card in the phone's alerts, updating without a new sound
- [ ] History, order again, bill of a past order
- [ ] Stars, words, photo after the meal
- [ ] Night look on every screen
- [ ] No internet: the app says so and Try again works

### Kitchen
- [ ] Bell with the app closed, on silent, over the lock screen
- [ ] Set up this phone shows what is missing and each Set opens the right page
- [ ] New, Cooking, Ready, handover with the rider's code
- [ ] No with a reason; Busy; open and close times
- [ ] Sold out and back
- [ ] Today: orders, cash, what customers said
- [ ] The day ahead, the next pot, what is left, shopping

### Rider
- [ ] Notice about location, I agree, go online and offline
- [ ] Bell for a delivery with the app closed
- [ ] His place is sent with the app closed (watch the customer's map for 5 minutes)
- [ ] Pick up with code, Navigate opens maps, I am at the door, door code, collect by cash or UPI
- [ ] Could not deliver
- [ ] Today, his stars, past days, cash to hand over

### Admin
- [ ] Orders with what needs him; one order with every step
- [ ] Cancel and money back
- [ ] The city map; a kitchen with its place and reach; menu and dishes; photos
- [ ] People: add a cook, a rider; take one away
- [ ] Numbers, Yesterday, Orders we missed, Where to open next
- [ ] Settings: delivery charge, support number, ways to pay
- [ ] Is everything working
- [ ] Who decides (rule or model) for each of the nine choices

### Small pages (no app needed)
- [ ] The bare address opens the customer app
- [ ] Privacy, Terms, their full texts, Refunds, Delivery, Contact
- [ ] Get GoServe: on an Android phone, on an iPhone (three taps, then the icon opens the app), on a laptop (scan the code with a phone)

## Part 3. Trouble on purpose
- [ ] Two customers order the last portion at the same second: one gets it, one is told
- [ ] The customer's internet goes off while the order runs, and comes back
- [ ] The rider's phone loses GPS for 2 minutes
- [ ] The kitchen phone is switched off and on: the open orders are there, the bell rings for a waiting one
- [ ] Double tap on Place order: one order only
- [ ] Wrong code three times at sign-in
- [ ] A cheap Android phone (2 GB) on a slow line: the app opens in a time you accept
- [ ] 20 orders in 10 minutes with two riders: nothing is lost, late ones say late

## Part 4. Go-live checklist. Every box, before the first real customer.

### Facts only the owner has (file `app/src/legal/facts.ts`)
- [ ] The day the texts start
- [ ] CIN, GSTIN, FSSAI number of GoServe, registered address
- [ ] Grievance officer: name, title, phone, email
- [ ] SMS company's name
- [ ] Support phone (also set it in the Admin app)
- [ ] The build prints no "still to fill" line

### Law
- [ ] A lawyer has read Privacy, Terms, Refunds, Delivery
- [ ] He has said whether Telegram (alerts to our own team) must be named in Privacy
- [ ] Each kitchen has its own FSSAI number and allergy list in the Admin app

### Server (owner's own steps)
- [ ] Supabase plan with daily backups; a backup was restored once as a test
- [ ] Database files, then functions, then web: released in this order, in a quiet hour
- [ ] Secrets set: money_url, money_secret, push_notify_url, push_notify_secret
- [ ] Settings set: PUSH_PROVIDER=real, FCM_SERVICE_ACCOUNT, VAPID keys, PAYMENTS_PROVIDER=razorpay with its three keys, MONEY_SECRET, OTP_SMS_PROVIDER, LEGACY_KEYS
- [ ] OTP_TEST_NUMBERS is empty on the live server
- [ ] The sign-in rate limit for guests is raised
- [ ] A watcher outside calls `/functions/v1/health` every minute and phones the owner
- [ ] `cron.job_run_details` shows `tick_run` running every minute
- [ ] The AI parts stay on the test server until the owner says otherwise

### Payments and SMS
- [ ] Razorpay live keys; one real ₹1 payment and its money back
- [ ] The SMS sender is approved; a real code arrives in under 10 seconds on Jio, Airtel and Vi

### Android apps
- [ ] All four apps build and are signed with the same key that Play has
- [ ] Customer app: open testing passed, then production
- [ ] Kitchen, rider, admin: at least closed testing, installed on the real staff phones
- [ ] On every staff phone: Set up this phone shows "Nothing is left"; Ring once rings
- [ ] Play Console: data safety form, the address for deleting an account (`/privacy/#delete`), the privacy address
- [ ] The rider app's location notice was accepted by Play

### iPhone
- [ ] Decided: three taps (Home Screen) for the first weeks, or wait for the native app

### People
- [ ] Each kitchen: one test order with the real cook on his own phone
- [ ] Each rider: one test delivery
- [ ] Who phones a kitchen that does not hear the bell: name and number written down
- [ ] Support phone is answered during kitchen hours

### The last hour
- [ ] The whole test suite was green on the exact version that goes live
- [ ] Parts 1 to 3 of this page were done on that version
- [ ] The test orders and test people are removed from the live server
- [ ] Delivery charge, menu and prices are the real ones
- [ ] The owner has the way back written down: which version to return to, and how
