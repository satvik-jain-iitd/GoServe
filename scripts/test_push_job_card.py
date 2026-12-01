# Story 1896: push_job_v2 hands the Edge Function what the Android order card draws: the kitchen's name and phone, and the rider's phone once a rider has the order.
# Scenario: Given an order in preparing, then the job has the kitchen name and phone and no rider phone; Given the order is out for delivery with a rider, then it also has the rider phone.
# Every check ends in ROLLBACK. Needs SUPABASE_ACCESS_TOKEN (vault 02_databases.env); skipped without it.
# Run: set -a; . ~/Desktop/Secrets/02_databases.env; set +a; APPLIED=1 python3 -m unittest scripts/test_push_job_card.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN
from test_payments import O, run

JOB = f"(select push_job_v2('{O}')) as job"
RIDER = ["insert into riders (user_id, name, phone, online) values ('00000000-0000-0000-0000-0000000000c9', 'Raju', '9000000002', true)",
         f"update orders set rider_id = '00000000-0000-0000-0000-0000000000c9' where id = '{O}'"]
KITCHEN = ["update kitchens set name = 'Hauz Khas Kitchen', phone = '9000000001' where id = (select kitchen_id from orders where id = '%s')" % O]


def to(status):
    return f"update orders set status = '{status}' where id = '{O}'"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class PushJobCard(unittest.TestCase):
    def test_preparing_has_the_kitchen_and_no_rider_phone(self):
        r = run(KITCHEN, RIDER, to("accepted"), to("preparing"), final=JOB)
        self.assertEqual((r["job"]["kitchen"], r["job"]["kitchen_phone"], r["job"].get("rider_phone")), ("Hauz Khas Kitchen", "9000000001", None), r)

    def test_out_for_delivery_adds_the_rider_phone(self):
        r = run(KITCHEN, RIDER, to("accepted"), to("preparing"), to("ready"), to("out_for_delivery"), final=JOB)
        self.assertEqual(r["job"]["rider_phone"], "9000000002", r)
        self.assertEqual(r["job"]["status"], "out_for_delivery", r)

    def test_no_distance_and_no_clock_in_the_job(self):
        r = run(KITCHEN, RIDER, to("accepted"), to("preparing"), to("ready"), to("out_for_delivery"), final=JOB)
        for k in r["job"]:
            self.assertNotRegex(k, r"(?i)dist|km|clock|pin|time")

    def test_a_delivered_order_has_no_phones(self):
        r = run(KITCHEN, RIDER, to("accepted"), to("preparing"), to("ready"), to("out_for_delivery"), to("delivered"), final=JOB)
        self.assertEqual((r["job"].get("rider_phone"), r["job"].get("kitchen_phone")), (None, None), r)


if __name__ == "__main__":
    unittest.main()
