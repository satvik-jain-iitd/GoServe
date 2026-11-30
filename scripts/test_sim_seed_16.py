# Story sim-seed-16: the Simulator seed builds the 16 kitchens and 14 dishes that prod has, with 2 riders in each of 7 cities. Every check ends in ROLLBACK.
# The migration is run inside each transaction first, so this passes before and after it is applied. SKIP_MIG=1 runs against the database as it is (the red run).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_sim_seed_16.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

_MIGS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "supabase", "migrations")
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(_MIGS, "20261130100000_sim_seed_16_kitchens.sql")).read()


def run(*stmts):
    return sql("begin; " + MIG + "; " + "; ".join(stmts) + "; rollback;")


SEED = ["select sim_reset()", "select sim_seed('{}'::jsonb)"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class SimSeed16(unittest.TestCase):
    def test_16_kitchens_14_dishes_each_14_riders(self):
        r = run(*SEED, "select (select count(*) from kitchens where synthetic) k, (select count(*) from riders where synthetic) r, (select count(*) from menu_items where synthetic) d")
        self.assertEqual((r[-1]["k"], r[-1]["r"], r[-1]["d"]), (16, 14, 224), r)

    def test_every_kitchen_is_open_all_day_and_named_owner_kitchen(self):
        r = run(*SEED, "select count(*) filter (where open and active and opens_at = '00:00' and closes_at = '23:59' and name like '%''s Kitchen') ok, count(*) n from kitchens where synthetic")
        self.assertEqual((r[-1]["ok"], r[-1]["n"]), (16, 16), r)

    def test_the_menu_is_the_14_prod_dishes(self):
        r = run(*SEED, "select string_agg(name || '|' || category || '|' || price_paise / 100 || '|' || veg, ';' order by sort) m from menu_items where synthetic and kitchen_id = md5('dream-kitchen-1')::uuid")
        self.assertEqual(r[-1]["m"], "Veg Thali|Thali|135|true;Non Veg Thali|Thali|225|false;Rajma chawal|Mini Meals|125|true;Chhole Chawal|Mini Meals|90|true;"
                         "Kadhai paneer|Vegetable|210|true;Matar Paneer|Vegetable|200|true;Chana Fry|Vegetable|140|true;Mix Veg|Vegetable|110|true;Yellow Daal|Daal|70|true;"
                         "Mix Daal|Daal|75|true;Jeera Rice|Rice|95|true;Plain rice|Rice|80|true;Butter Roti|Chapati|12|true;Plain roti|Chapati|8|true", r)

    def test_the_kitchens_are_in_7_cities_and_every_pin_has_a_drop_point(self):
        r = run(*SEED, "select (select count(distinct pc) from kitchens, unnest(pin_codes) pc where synthetic) pins, "
                       "(select count(*) from (select unnest(pin_codes) pc from kitchens where synthetic) x where pc not in (select pin from pin_points)) missing, "
                       "(select count(*) from kitchens where synthetic and name = 'Mohan''s Kitchen' and address like '%Patna%') mohan")
        self.assertEqual((r[-1]["pins"], r[-1]["missing"], r[-1]["mohan"]), (11, 0, 1), r)

    def test_2_riders_per_city_near_a_kitchen(self):
        r = run(*SEED, "select count(*) filter (where exists (select 1 from kitchens k where k.synthetic and abs(k.lat - riders.lat) < 0.01 and abs(k.lng - riders.lng) < 0.01)) near, "
                       "count(*) n from riders where synthetic")
        self.assertEqual((r[-1]["near"], r[-1]["n"]), (14, 14), r)

    def test_every_dish_has_the_photo_of_its_own_name_in_all_16_kitchens(self):
        # story 1845: the photo goes by the dish name, not by its number. The file name at the end of the address is the photo of that dish on prod.
        want = {
    "Butter Roti": "a4fdeda7-9d15-439d-9156-2f301e680d41.jpg",
    "Chana Fry": "e9324f86-2d02-48b2-87c6-cc0cf167249b.jpg",
    "Chhole Chawal": "1b3f3ceb-3e92-448e-9a91-f7607dd6df8e.jpg",
    "Jeera Rice": "c13b5527-428c-4d29-b5b5-920068e6ffb9.jpg",
    "Kadhai paneer": "fcddb4ee-764d-4d29-9f24-8172a574a460.jpg",
    "Matar Paneer": "4eb77556-56c0-43cd-bdfe-9617481208f9.jpg",
    "Mix Daal": "1e3fe904-4696-4238-b4e6-6efe548591f0.jpg",
    "Mix Veg": "e2074144-2c10-4262-9988-5486c33745eb.jpg",
    "Non Veg Thali": "a63bc1be-f4dd-4adb-b616-617a1be7f693.jpg",
    "Plain rice": "1584d5d8-4326-453e-a361-d893e13646e3.jpg",
    "Plain roti": "a95072a5-26ce-49b3-be3e-71c53cf95fde.jpg",
    "Rajma chawal": "10b3ad2c-b01e-408d-ab4d-a45b08507486.png",
    "Veg Thali": "72797868-c7cc-4fd8-84cb-1bef08b1b2d9.jpg",
    "Yellow Daal": "636f3fbd-deac-4aaf-aac1-105c70778d59.jpg"
        }
        r = run(*SEED, "select name, count(*) n, count(distinct image_url) u, min(image_url) url from menu_items where synthetic group by name")
        self.assertEqual(len(r), 14, r)
        for x in r:
            self.assertEqual((x["n"], x["u"], x["url"].rsplit("/", 1)[1] if x["url"] else None), (16, 1, want[x["name"]]), x)

    def test_seed_twice_gives_the_same_ids(self):
        r = run(*SEED, "create temp table a as select id from kitchens where synthetic", "select sim_seed('{}'::jsonb)",
                "select (select count(*) from kitchens where synthetic and id not in (select id from a)) changed, (select count(*) from kitchens where synthetic) n")
        self.assertEqual((r[-1]["changed"], r[-1]["n"]), (0, 16), r)


if __name__ == "__main__":
    unittest.main()
