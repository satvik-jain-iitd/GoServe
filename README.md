# GoServe

GoServe is a hot-meal delivery app for home kitchens. This page says what is built today. It does not promise anything.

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
| The server is Supabase (Postgres) with edge functions for orders, push, payments and more. | [`supabase/migrations`](supabase/migrations), [`supabase/functions`](supabase/functions). |
| The order workflows and the error alert are built in n8n. | [`ops/n8n/order`](ops/n8n/order). |
| The Android app is built from this folder. It shows the web app and takes push messages. | [`ops/android/customer`](ops/android/customer), [`build-apk.yml`](.github/workflows/build-apk.yml). |
| Tests run on every pull request. | [`ci.yml`](.github/workflows/ci.yml), [Actions](https://github.com/satvik-jain-iitd/GoServe/actions). |

## On `main`, but the database step has not run on production

These four database changes are in [`supabase/migrations`](supabase/migrations). The owner runs them on production by hand. Until then, treat each one as not live.

- `orders_status_guard`: nobody writes an order status by hand.
- `purge_money_note`: deleting an account also wipes the rider's note about money not collected.
- `push_job_card_fields`: the Android order card shows the kitchen name and phone, and the rider's phone.
- `nearest_pin_trust`: fixes the nearest-pin lookup, which failed with a permission error.

## On dev, not on production yet

Dev is the test copy: [goserve-app-dev.vercel.app](https://goserve-app-dev.vercel.app/customer/).

- A nightly test that drives one order through customer, kitchen, rider and admin. It runs on dev only. Story [#1864](https://github.com/satvik-jain-iitd/GoServe/issues/1864) is open, so it is not finished.
- `nightly_clear_v1`, a dev-only database function that removes the nightly test order. It refuses to run on production.

## Not built

Everything else. The open issues are the list: [open issues](https://github.com/satvik-jain-iitd/GoServe/issues).

---

## Where the plans and records are

The plans, decisions and the review notes live on the [`documents` branch](https://github.com/satvik-jain-iitd/GoServe/tree/documents). They are not on `main`.

How code moves: a branch off `dev`, a pull request, a review by a second account, then a release pull request to `main`. See the [pull requests](https://github.com/satvik-jain-iitd/GoServe/pulls).

**Contact:** [hello@letsdwelo.in](mailto:hello@letsdwelo.in)
