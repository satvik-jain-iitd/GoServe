#!/usr/bin/env python3
"""How long the reads take that every phone asks again and again, with many old orders. Only on a throwaway local database (GS_DB_URL); everything is rolled back.
Usage: GS_DB_URL=... python3 scripts/measure_reads.py [orders, default 360000]   exit 1 = a read is slower than its limit"""
import os, sys, time
import psycopg

URL = os.environ.get("GS_DB_URL", "")
if "127.0.0.1" not in URL and "localhost" not in URL:
    sys.exit("only on a local database: set GS_DB_URL")
N = int(sys.argv[1]) if len(sys.argv) > 1 else 360_000
K, K2, COOK, ADM, CUST, RIDER = ("00000000-0000-0000-0000-0000000000" + x for x in ("b1", "b2", "c5", "c6", "a1", "a2"))
COLS = ("id, session_id, kitchen_id, status, items, total_paise, bill, instructions, created_at, updated_at, accepted_at, promised_at, delivered_at, payment_method, paid_at, paid_by, "
        "money_due_reason, rider_id, cash_handed_at, cancel_reason, cancelled_by")
READS = [   # name, who, limit in ms, the read as the app asks it
    ("kitchen list", COOK, 40, f"select {COLS} from orders where kitchen_id = '{K}' and (status not in ('delivered','cancelled') or created_at >= date_trunc('day', now()) - interval '1 day' or (status = 'delivered' and cash_handed_at is null and paid_by = 'cash')) order by created_at desc limit 1000"),
    ("customer's history", CUST, 20, f"select {COLS} from orders where session_id = '{CUST}' order by created_at desc limit 1000"),
    ("rider's list", RIDER, 40, f"select {COLS} from orders where rider_id = '{RIDER}' and (updated_at >= now() - interval '9 days' or status not in ('delivered','cancelled') or (status = 'delivered' and cash_handed_at is null and paid_by = 'cash')) order by created_at desc limit 1000"),
    ("admin's orders", ADM, 60, f"select {COLS} from orders where created_at >= date_trunc('day', now()) or status in ('placed','accepted','preparing','ready','out_for_delivery') order by created_at desc limit 1000"),
    ("admin's day", ADM, 60, "select * from day_numbers_v1((now() at time zone 'Asia/Kolkata')::date)"),
    ("one order's steps", CUST, 10, f"select event, created_at from order_events where order_id = (select id from orders where session_id = '{CUST}' limit 1)"),
    ("the job", None, 120, "select order_watch_v2()"),
]
with psycopg.connect(URL) as c:
    c.execute("set session_replication_role = replica")
    c.execute(f"insert into auth.users (id) values ('{COOK}'), ('{ADM}'), ('{CUST}'), ('{RIDER}')")
    c.execute(f"insert into kitchens (id, name, pin_codes, lat, lng, prep_minutes) values ('{K}', 'One', array['119999'], 28.55, 77.2, 12), ('{K2}', 'Two', array['119998'], 28.6, 77.2, 12)")
    c.execute(f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{COOK}')"); c.execute(f"insert into admins (user_id) values ('{ADM}')"); c.execute(f"insert into riders (user_id, online) values ('{RIDER}', true)")
    # nine tenths old and done, the rest of today; 40 live; the customer has 50, the rider one in five of kitchen One
    c.execute(f"""insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, status, created_at, updated_at, paid_by, rider_id, cash_handed_at, accepted_at)
      select gen_random_uuid(), case when i % 2 = 0 then '{K}' else '{K2}' end::uuid, case when i % {max(N // 50, 1)} = 0 then '{CUST}' else 's' || i end, 'k' || i, '[{{"menu_item_id":"x","name":"Rajma chawal","qty":2,"price_paise":14000}}]', 28000, 'x',
             case when i <= 40 then (array['placed','accepted','preparing','ready','out_for_delivery'])[1 + i % 5] when i % 20 = 0 then 'cancelled' else 'delivered' end,
             now() - make_interval(secs => i * 90 * 86400.0 / {N}), now() - make_interval(secs => i * 90 * 86400.0 / {N}), case when i > 40 and i % 20 <> 0 then 'cash' end, case when i % 10 = 0 then '{RIDER}' end::uuid,
             case when i > 40 and i % 20 <> 0 then now() - make_interval(secs => i * 90 * 86400.0 / {N}) end, now() - interval '1 minute'
        from generate_series(1, {N}) i""")
    c.execute("insert into order_events (order_id, kitchen_id, session_id, event, actor, created_at) select o.id, o.kitchen_id, o.session_id, e, 'x', o.created_at from orders o, unnest(array['order.placed','order.accepted','order.ready','order.picked_up']) e")
    c.execute("set session_replication_role = origin"); c.execute("analyze orders"); c.execute("analyze order_events")
    bad = 0
    for name, who, limit, q in READS:
        took = []
        for _ in range(4):
            c.execute("savepoint s")
            if who:
                c.execute("set local role authenticated"); c.execute("select set_config('request.jwt.claims', %s, true)", ('{"sub":"%s","role":"authenticated"}' % who,))
            t = time.perf_counter(); rows = len(c.execute(q).fetchall()); took.append((time.perf_counter() - t) * 1000)
            c.execute("rollback to s")
        ms = sorted(took)[1]; bad += ms > limit
        print(f"{'  ' if ms <= limit else '! '}{name:20s} {ms:8.1f} ms   (limit {limit})   {rows} rows")
    c.rollback()
sys.exit(1 if bad else 0)
