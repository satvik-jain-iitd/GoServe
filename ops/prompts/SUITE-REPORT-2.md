# Suite report 2 (database and city only)
Date and time: 2026-12-26 09:11 IST (finished after 29m26s)
Commit tested: 2d95d681

## Every step
| part | step | code | seconds | status |
| --- | --- | --- | --- | --- |
| db | city | 1 | 38 | FAILED |
| db | rows | 0 | 0 | PASSED |
| db | rules | 1 | 124 | FAILED |
| db | known | 1 | 0 | FAILED |
| db | calls | 0 | 0 | PASSED |
| city | days | 1 | 1348 | FAILED |
| city | calls | 0 | 5 | PASSED |
| city | rush | 0 | 247 | PASSED |

## Every step that failed

### db.city (`suite-out/db.city.log`, last 60 lines)
```
the AI part stands
functions stopped: env: own: No such file or directory
```

### db.rules (`suite-out/db.rules.log`, last 60 lines)
```
                ^^^^^^^^^
FileNotFoundError: [Errno 2] No such file or directory: '/Users/satvikjain/Documents/GoServe-clean-test/scripts/../ops/android/customer/app/src/main/java/in/goserve/customer/LauncherActivity.java'

======================================================================
ERROR: test_no_internet_shows_the_approved_frame_a_with_one_try_again (test_webview_shell.WebViewShell.test_no_internet_shows_the_approved_frame_a_with_one_try_again)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/Users/satvikjain/Documents/GoServe-clean-test/scripts/test_webview_shell.py", line 12, in setUp
    self.text = open(ACT).read()
                ^^^^^^^^^
FileNotFoundError: [Errno 2] No such file or directory: '/Users/satvikjain/Documents/GoServe-clean-test/scripts/../ops/android/customer/app/src/main/java/in/goserve/customer/LauncherActivity.java'

======================================================================
ERROR: test_only_our_site_loads_inside (test_webview_shell.WebViewShell.test_only_our_site_loads_inside)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/Users/satvikjain/Documents/GoServe-clean-test/scripts/test_webview_shell.py", line 12, in setUp
    self.text = open(ACT).read()
                ^^^^^^^^^
FileNotFoundError: [Errno 2] No such file or directory: '/Users/satvikjain/Documents/GoServe-clean-test/scripts/../ops/android/customer/app/src/main/java/in/goserve/customer/LauncherActivity.java'

======================================================================
ERROR: test_the_look_does_not_move (test_webview_shell.WebViewShell.test_the_look_does_not_move)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/Users/satvikjain/Documents/GoServe-clean-test/scripts/test_webview_shell.py", line 12, in setUp
    self.text = open(ACT).read()
                ^^^^^^^^^
FileNotFoundError: [Errno 2] No such file or directory: '/Users/satvikjain/Documents/GoServe-clean-test/scripts/../ops/android/customer/app/src/main/java/in/goserve/customer/LauncherActivity.java'

======================================================================
ERROR: test_the_page_knows_it_is_in_the_app (test_webview_shell.WebViewShell.test_the_page_knows_it_is_in_the_app)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/Users/satvikjain/Documents/GoServe-clean-test/scripts/test_webview_shell.py", line 12, in setUp
    self.text = open(ACT).read()
                ^^^^^^^^^
FileNotFoundError: [Errno 2] No such file or directory: '/Users/satvikjain/Documents/GoServe-clean-test/scripts/../ops/android/customer/app/src/main/java/in/goserve/customer/LauncherActivity.java'

======================================================================
ERROR: test_the_webview_is_locked_down (test_webview_shell.WebViewShell.test_the_webview_is_locked_down)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/Users/satvikjain/Documents/GoServe-clean-test/scripts/test_webview_shell.py", line 12, in setUp
    self.text = open(ACT).read()
                ^^^^^^^^^
FileNotFoundError: [Errno 2] No such file or directory: '/Users/satvikjain/Documents/GoServe-clean-test/scripts/../ops/android/customer/app/src/main/java/in/goserve/customer/LauncherActivity.java'

----------------------------------------------------------------------
Ran 1416 tests in 122.649s

FAILED (errors=11, skipped=15)

Prod project 'GoServe' (prodprodprodprodprod): 0 tables now. Plan: 0001_schema.sql, 0002_rls_realtime_menu.sql, 0003_order_functions.sql, 0004_session_order_cap.sql, 0005_rider_event.sql, 0006_demo_sessions.sql, 0007_ops_read.sql, 0008_feedback.sql, 0009_paid_by.sql, 0011_kitchen_staff.sql, 0012_staff_role.sql, 0013_city_model.sql, 0014_admin_people.sql, 0015_menu_storage.sql, 0016_order_contact.sql, 0017_day_numbers.sql, 0018_dispatch.sql, 0019_kitchen_controls.sql, 0020_push.sql, 0021_order_rider.sql, 0022_kitchen_rules.sql, 0023_one_kitchen_per_staff.sql, 0024_pilot_numbers.sql, 0025_health_numbers.sql, 0026_pilot_pins_per_kitchen.sql, 0027_cash_handover.sql, 0028_synthetic_city.sql, 0029_sim_tick.sql, 0030_sim_status.sql, 0031_decision_engine.sql, 0032_dispatch_batch.sql, 0033_nearest_first.sql, 0034_dream_city.sql, 0035_sim_riders_serve_all.sql, 0036_sim_orders.sql, 0037_wok_house.sql, 0038_dish_photos.sql, 0039_jev_daily_cap.sql, 0040_prune_rider_pings.sql, 0041_kitchen_hours.sql, 0042_demo_pins.sql, 0043_demo_mode.sql, 0044_order_trace.sql, 0045_push_outbox.sql, 0046_health_limits.sql, 0047_push_outbox_reoffer.sql, 0048_field_rules.sql, 0049_realtime_menu.sql, 0050_open_alerts.sql, 0051_seed_veg_fix.sql, 0052_delete_my_account.sql, 0053_sim_reset_all.sql, 0054_retire_join_session.sql, then anonymous sign-in on.
Anonymous sign-in is OFF
Dry run. Nothing written. Add --apply (after the owner's yes) to run the plan.
Prod project 'GoServe' (prodprodprodprodprod): 0 tables now. Plan: 0001_schema.sql, 0002_rls_realtime_menu.sql, 0003_order_functions.sql, 0004_session_order_cap.sql, 0005_rider_event.sql, 0006_demo_sessions.sql, 0007_ops_read.sql, 0008_feedback.sql, 0009_paid_by.sql, 0011_kitchen_staff.sql, 0012_staff_role.sql, 0013_city_model.sql, 0014_admin_people.sql, 0015_menu_storage.sql, 0016_order_contact.sql, 0017_day_numbers.sql, 0018_dispatch.sql, 0019_kitchen_controls.sql, 0020_push.sql, 0021_order_rider.sql, 0022_kitchen_rules.sql, 0023_one_kitchen_per_staff.sql, 0024_pilot_numbers.sql, 0025_health_numbers.sql, 0026_pilot_pins_per_kitchen.sql, 0027_cash_handover.sql, 0028_synthetic_city.sql, 0029_sim_tick.sql, 0030_sim_status.sql, 0031_decision_engine.sql, 0032_dispatch_batch.sql, 0033_nearest_first.sql, 0034_dream_city.sql, 0035_sim_riders_serve_all.sql, 0036_sim_orders.sql, 0037_wok_house.sql, 0038_dish_photos.sql, 0039_jev_daily_cap.sql, 0040_prune_rider_pings.sql, 0041_kitchen_hours.sql, 0042_demo_pins.sql, 0043_demo_mode.sql, 0044_order_trace.sql, 0045_push_outbox.sql, 0046_health_limits.sql, 0047_push_outbox_reoffer.sql, 0048_field_rules.sql, 0049_realtime_menu.sql, 0050_open_alerts.sql, 0051_seed_veg_fix.sql, 0052_delete_my_account.sql, 0053_sim_reset_all.sql, 0054_retire_join_session.sql, then anonymous sign-in on.
Anonymous sign-in is OFF
Dry run. Nothing written. Add --apply (after the owner's yes) to run the plan.
wrote ../../../../var/folders/r6/ffncwp012cd33_7zmj6rzps40000gn/T/tmpvp8p1foi/out/index.html
```

### db.known (`suite-out/db.known.log`, last 60 lines)
```
new failure: test_launch_guard.Workflow.test_the_privacy_page_says_the_app_is_in_testing_while_the_code_is_set
new failure: test_webview_shell.WebViewShell.test_a_cold_open_shows_the_waiting_mark_not_a_white_flash
new failure: test_webview_shell.WebViewShell.test_a_killed_page_renderer_does_not_close_the_app
new failure: test_webview_shell.WebViewShell.test_a_reinstall_does_not_bring_back_the_last_login
new failure: test_webview_shell.WebViewShell.test_it_is_a_webview_not_a_chrome_hand_off
new failure: test_webview_shell.WebViewShell.test_no_chrome_shell_part_is_left
new failure: test_webview_shell.WebViewShell.test_no_internet_shows_the_approved_frame_a_with_one_try_again
new failure: test_webview_shell.WebViewShell.test_only_our_site_loads_inside
new failure: test_webview_shell.WebViewShell.test_the_look_does_not_move
new failure: test_webview_shell.WebViewShell.test_the_page_knows_it_is_in_the_app
new failure: test_webview_shell.WebViewShell.test_the_webview_is_locked_down
```

### city.days (`suite-out/city.days.log`, last 60 lines)
```

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/city/two-at-once-an-account-wit-ca1d7--the-number-can-order-again/trace.zip
    Usage:

        npx playwright show-trace test-results/city/two-at-once-an-account-wit-ca1d7--the-number-can-order-again/trace.zip

    ────────────────────────────────────────────────────────────────────────────────────────────────

  49 failed
    tests/city/admin-day.spec.ts:18:1 › nobody answers an order: it stands on top, he calls or cancels with a reason, and everyone hears it 
    tests/city/admin-day.spec.ts:26:1 › two stars: he reads her words, gives the money back with his own UPI app, she hears it once, and the bill says it 
    tests/city/admin-day.spec.ts:34:1 › a kitchen leaves with an order still cooking: closed to customers at once, the cook finishes, then her door closes; and it comes back 
    tests/city/admin-day.spec.ts:41:1 › he moves the place, opens the reach, changes a price and takes a dish off: the customer's menu follows, and the dish is back tomorrow 
    tests/city/admin-day.spec.ts:48:1 › the numbers are the day's own, and the page Is everything working? tells the truth of this server 
    tests/city/admin-day.spec.ts:53:1 › nobody but the owner gets in: a cook, a rider, a customer and a guest ask every door of his and hear no 
    tests/city/after-the-meal.spec.ts:5:1 › a bad meal is told with a photo, a person can read it, and nobody else; then he goes and takes it with him 
    tests/city/after-the-meal.spec.ts:46:1 › why he cancelled is asked once and can be changed; the owner can read it 
    tests/city/ai-day.spec.ts:6:1 › four weeks tell the kitchen its evening; who we could not serve stands on the owner's map, and hears from us the day a kitchen reaches him 
    tests/city/ai-day.spec.ts:79:1 › the photo of the packed food goes from the kitchen's camera to the customer's own order, to nobody else, and its file goes when its month is over 
    tests/city/ai-day.spec.ts:118:1 › a busy kitchen offers a later half hour: the order is held for that time, the cook reads when to start, the customer reads the minutes he asked for 
    tests/city/alerts.spec.ts:5:1 › sold out, asked for, back again: told once and only who asked; the cook hears his own bell at Open; the owner hears when no order can come in 
    tests/city/crowded.spec.ts:10:1 › twelve orders go through all their steps while the server's clock steps without a pause: nobody stands in another's way 
    tests/city/every-door.spec.ts:17:1 › every address in the contract answers a person with a real answer 
    tests/city/hard-days.spec.ts:13:1 › the kitchen's app is closed and nobody answers: it rings on, your phone rings at 4, the order ends at 10 and everybody knows 
    tests/city/hard-days.spec.ts:35:1 › you tap I am on it: your ring stops, the order gets its 15 minutes, and the kitchen's yes changes your line without a sound 
    tests/city/hard-days.spec.ts:50:1 › the message service is down, hangs, and forgets a phone: nothing is lost, nobody waits for another, a dead phone is not tried again 
    tests/city/hard-days.spec.ts:73:1 › our own functions are down when the order comes: the alert waits and leaves with the next step of the clock 
    tests/city/hard-days.spec.ts:88:1 › the rider's app is closed: named, he hears it three times; without a sign the next rider gets it, and he is told not to go 
    tests/city/hard-days.spec.ts:109:1 › the customer's page is closed and opened again: the order is still there, and the cook's second tap changes nothing 
    tests/city/kitchen-day.spec.ts:13:1 › a no with its reason: the customer reads the same words, the dish leaves every menu, and is back in the morning 
    tests/city/kitchen-day.spec.ts:25:1 › busy gives everybody 15 minutes more, closed stops new orders, and the owner and the second phone of the kitchen know it 
    tests/city/kitchen-day.spec.ts:34:1 › the rider reads his code to the cook: a wrong one gives nothing away, the right one sends the food on its way on every screen 
    tests/city/kitchen-day.spec.ts:44:1 › the photo of the day opens the menu once the owner said yes; the stars come back to the cook without a name 
    tests/city/money-online.spec.ts:22:1 › he pays, the message comes twice: the kitchen rings only after the money, and once 
    tests/city/money-online.spec.ts:38:1 › the message never comes: his app asks when he is back, and if it does not, the clock does 
    tests/city/money-online.spec.ts:50:1 › he never pays: after 15 minutes the order ends, and money that still comes goes back by itself, once 
    tests/city/money-online.spec.ts:64:1 › he paid and the kitchen cannot cook it: all of it goes back; the company is down first, the money still goes, once 
    tests/city/money-online.spec.ts:77:1 › he changes his mind and pays at the door: the order goes on, and if the UPI money comes after all, it goes back 
    tests/city/one-order.spec.ts:5:1 › one order, four apps open, everybody sees the same and is told once 
    tests/city/rider-day.spec.ts:17:1 › his place: a no sends nothing and leaves him offline; a yes brings the customer the map; offline, it stops at once 
    tests/city/rider-day.spec.ts:29:1 › the customer's code at the door: a wrong one hands nothing over, the right one ends it on all four screens 
    tests/city/rider-day.spec.ts:40:1 › he could not deliver: the reason is kept for the owner, the customer hears it kindly, nobody owes anything, and the next door is his 
    tests/city/rider-day.spec.ts:49:1 › the owner cancels while he rides to the kitchen, and once while the food is with him: his page says where the food goes 
    tests/city/rider-day.spec.ts:57:1 › his stars: nothing on the same day, the next morning without a name, and a low one never with its words 
    tests/city/slow-phone.spec.ts:18:1 › a cheap phone on a slow line: each app shows itself in time, and the second opening is quicker 
    tests/city/the-bill.spec.ts:21:1 › the cook runs out of a dish while it stands on a bill: the customer is asked, and all four see the order he chose 
    tests/city/the-bill.spec.ts:37:1 › the owner opens paying in the app; the customer pays on the company's page; the kitchen rings after the money, once 
    tests/city/two-at-once.spec.ts:12:1 › the rider knows where to go and whom to call; the cook sees neither the number nor the house 
    tests/city/two-at-once.spec.ts:28:1 › Place order: two quick taps, and the answer to the first is lost: one order, one ring 
    tests/city/two-at-once.spec.ts:45:1 › Accept, Ready and Delivered with the answer lost: the same tap again is a yes, one event each, the money once 
    tests/city/two-at-once.spec.ts:59:1 › he cancels in the same moment as the cook accepts, ten times: always one truth, and nobody hears the other 
    tests/city/two-at-once.spec.ts:74:1 › the cook says no: the customer reads why, nothing rings on, nothing is owed 
    tests/city/two-at-once.spec.ts:85:1 › nobody is at home, and another says he has paid: the owner hears of it, and no cash is written into the rider's pocket 
    tests/city/two-at-once.spec.ts:99:1 › he pays by UPI at the door: the bank has it, the rider's cash stays at nothing 
    tests/city/two-at-once.spec.ts:106:1 › two phones in one kitchen: both ring, one says yes, both are quiet, and the other's ticket has moved 
    tests/city/two-at-once.spec.ts:117:1 › the live line is cut and alerts are off: the cook's open page and the owner's still show the order within 35 seconds 
    tests/city/two-at-once.spec.ts:127:1 › the owner cancels an order that is being cooked: all four screens and the cook's and the rider's phones say so 
    tests/city/two-at-once.spec.ts:141:1 › an account with an order on the way cannot be deleted; afterwards it can, and the number can order again 
  1 passed (22.5m)
```

## The city's own logs, if the step "city" or "stands" failed

### `/tmp/goserve-city/gate.log` (last 30 lines)
```
the door is open on 54321
```

### `/tmp/goserve-city/functions.log` (last 30 lines)
```
env: own: No such file or directory
```

## Did I change any file of the project?
No.

```
$ git status --short
(empty before writing ops/prompts/SUITE-REPORT-2.md)
```
