# GoServe

GoServe is a hot-meal delivery app. It has four apps: customer, kitchen, rider and admin. This page says what is built today. It does not promise anything.

Last checked: 2 Dec 2026. Each line below can be checked. A link, a file or a table backs it.

---

## Live today

Live means on `main` and on the production web address.

| What | How to check it |
|---|---|
| Four web apps open: customer, kitchen, rider, admin. | [Customer](https://goserve-app.pages.dev/customer/), [Kitchen](https://goserve-app.pages.dev/kitchen/), [Rider](https://goserve-app.pages.dev/rider/), [Admin](https://goserve-app.pages.dev/admin/). All four answered on 2 Dec 2026. |
| A customer picks dishes, sees the bill, places an order, follows it, and can cancel it. | Screens: [`MenuScreen`](app/src/screens/MenuScreen.tsx), [`BillScreen`](app/src/screens/BillScreen.tsx), [`PlacedScreen`](app/src/screens/PlacedScreen.tsx), [`CancelSheet`](app/src/screens/CancelSheet.tsx). |
| The customer never sees a distance in km. | Story [#1871](https://github.com/satvik-jain-iitd/GoServe/issues/1871). |
| Sign-in exists: a phone code and a Google account. | [`app/src/lib/otp.ts`](app/src/lib/otp.ts), [`app/src/lib/auth.ts`](app/src/lib/auth.ts). |
| A kitchen sees new orders, accepts or declines, starts cooking and marks ready. | [`KitchenScreen`](app/src/screens/KitchenScreen.tsx). |
| A rider picks up, says arriving, collects the money and marks delivered. | [`RiderScreen`](app/src/screens/RiderScreen.tsx). |
| An admin sees orders, the city, the numbers and the settings. | [`AdminScreen`](app/src/screens/AdminScreen.tsx). |
| Orders are paid in cash at the door. | The online payment code is a placeholder and is switched off on production: [`gateway.ts`](supabase/functions/_shared/gateway.ts), [`razorpay.ts`](supabase/functions/_shared/razorpay.ts). |
| The server is Supabase (Postgres) with edge functions for the menu, quotes, orders, order steps and push alerts. | [`supabase/migrations`](supabase/migrations), [`supabase/functions`](supabase/functions). |
| The menu shows an order capsule for an order in progress. | [`OrderCapsule.tsx`](app/src/ui/OrderCapsule.tsx), story [#1895](https://github.com/satvik-jain-iitd/GoServe/issues/1895). |
| Push alerts reach the Android app. Production has Firebase push set up. The Android app 1.0.9 is on Google Play (the owner's word, 2 Dec 2026). | [`supabase/functions/push`](supabase/functions/push), [`ops/android/customer`](ops/android/customer). |
| The kitchen pickup code is on: the rider tells the kitchen a code when taking an order. | [`handoverCode.ts`](app/src/lib/handoverCode.ts). |
| The code the rider takes from the customer exists but is switched off on production (setting `drop_code_on` is false, read on 2 Dec 2026). | [`handoverCode.ts`](app/src/lib/handoverCode.ts). |
| The order workflows and the error alert are built in n8n. | [`ops/n8n/order`](ops/n8n/order). |
| The Android app is built from this folder. It shows the web app and takes push messages. | [`ops/android/customer`](ops/android/customer), [`build-apk.yml`](.github/workflows/build-apk.yml). |
| Five database changes were applied on production on 2 Dec 2026, one file at a time. `nearest_pin_trust` fixes the nearest-pin lookup. `orders_status_guard` stops anyone writing an order status by hand. `purge_money_note` makes deleting an account also wipe the rider's note about money not collected. `push_job_card_fields` puts the kitchen name and phone, and the rider's phone, on the Android order card. `nightly_clear` adds `nightly_clear_v1` for the nightly test on dev; it refuses to run on production. | [`supabase/migrations`](supabase/migrations). |
| The `push` function (version 16) and the n8n `GS ERR 00` alert workflow were deployed to production on 2 Dec 2026, each on its own yes. `GS ERR 00` now sends one alert for each outage and one back-to-normal line. | [`supabase/functions/push`](supabase/functions/push), [`ops/n8n/order`](ops/n8n/order). |
| Tests run on every pull request. | [`ci.yml`](.github/workflows/ci.yml), [Actions](https://github.com/satvik-jain-iitd/GoServe/actions). |

## On dev, not on production yet

Dev is the test copy: [goserve-app-dev.vercel.app](https://goserve-app-dev.vercel.app/customer/).

- A nightly test that drives one order through customer, kitchen, rider and admin. Its timer is on `main` and it runs against dev only. Story [#1864](https://github.com/satvik-jain-iitd/GoServe/issues/1864) is open, so it is not finished.

## Not built

Everything else. The open issues are the list: [open issues](https://github.com/satvik-jain-iitd/GoServe/issues).

---

## Where the plans and records are

The plans, decisions and the review notes live on the [`documents` branch](https://github.com/satvik-jain-iitd/GoServe/tree/documents). They are not on `main`.

How code moves: a branch off `dev`, a pull request, a review by a second account, then a release pull request to `main`. See the [pull requests](https://github.com/satvik-jain-iitd/GoServe/pulls).

**Contact:** [hello@letsdwelo.in](mailto:hello@letsdwelo.in)
