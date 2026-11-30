-- Story sim-seed-16. The Simulator seed builds the same 16 kitchens and 14 dishes that prod now has, in 7 cities, with 2 riders per city.
-- The 16 rows are the kitchens of prod (read by qa on 30 Nov 2026): names, addresses, lat, lng, pins; radius 3000 and prep 20 minutes as prod. Dish descriptions are prod's. Every kitchen is active and open 00:00 to 23:59.
-- A new forward migration: 0034, 0037, 0038, 0042 and 20261104120000 stay as they were. Same body as 20261104120000 (the p.part switch) with new data.
-- Kitchen n, dish j and rider i keep the old md5 keys, so Seed updates the rows of the old city in place. Riders 15 and up of the old city stay until Reset: run Reset first.
-- p.riders_per_kitchen now means riders per city (default 2, so 14). The dish photo goes by the dish NAME (the sixth value of each dish below: the photo of that dish on prod),
-- not by its number: dish_photos has no row for these 14 names. Photos of prod have no credit line, so image_credit is null.
create or replace function sim_seed(p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_per integer := least(greatest(coalesce((p->>'riders_per_kitchen')::integer, 2), 1), 20);
  v_online integer := least(greatest(coalesce((p->>'online_pct')::integer, 70), 0), 100);
  v_names text[] := array['Sachin Tendulkar', 'Virat Kohli', 'Kapil Dev', 'MS Dhoni', 'Sunil Gavaskar', 'Rahul Dravid', 'Sourav Ganguly', 'Mithali Raj', 'PV Sindhu', 'Mary Kom', 'Neeraj Chopra', 'Milkha Singh', 'Dhyan Chand', 'Abhinav Bindra', 'Saina Nehwal', 'Vishwanathan Anand', 'APJ Abdul Kalam', 'CV Raman', 'Homi Bhabha', 'Vikram Sarabhai', 'Srinivasa Ramanujan', 'Satyendra Nath Bose', 'Kalpana Chawla', 'Jagadish Chandra Bose', 'Amitabh Bachchan', 'Shah Rukh Khan', 'Dilip Kumar', 'Raj Kapoor', 'Madhubala', 'Nargis', 'Lata Mangeshkar', 'Kishore Kumar', 'Mohammed Rafi', 'Asha Bhosle', 'AR Rahman', 'Satyajit Ray', 'Ravi Shankar', 'Zakir Hussain', 'Bismillah Khan', 'Rabindranath Tagore'];
  v_city jsonb := $city$[
    {"n": 1, "name": "Sunita's Kitchen", "address": "Hans Enclave, Sector 33, Gurugram, Haryana", "lat": 28.4453686, "lng": 77.0257583, "opens": "00:00", "closes": "23:59", "pins": ["122001"]},
    {"n": 2, "name": "Madhav's Kitchen", "address": "Sector 33, Gurugram, Haryana", "lat": 28.4384785, "lng": 77.0251655, "opens": "00:00", "closes": "23:59", "pins": ["122001"]},
    {"n": 3, "name": "Kamla's Kitchen", "address": "RSEB Colony, Kota, Rajasthan", "lat": 25.2003478738389, "lng": 75.83904504776, "opens": "00:00", "closes": "23:59", "pins": ["324008"]},
    {"n": 4, "name": "Ram's Kitchen", "address": "Sakatpura, Kota, Rajasthan", "lat": 25.179724, "lng": 75.824257, "opens": "00:00", "closes": "23:59", "pins": ["324007", "324008"]},
    {"n": 5, "name": "Meena's Kitchen", "address": "Laxmi Nagar, East Delhi", "lat": 28.6305974, "lng": 77.277523, "opens": "00:00", "closes": "23:59", "pins": ["110092"]},
    {"n": 6, "name": "Geeta's Kitchen", "address": "Shakarpur, East Delhi", "lat": 28.6294888, "lng": 77.2810607, "opens": "00:00", "closes": "23:59", "pins": ["110092"]},
    {"n": 7, "name": "Lakshmi's Kitchen", "address": "HSR Layout Sector 1, Bengaluru, Karnataka", "lat": 12.9231694, "lng": 77.6516854, "opens": "00:00", "closes": "23:59", "pins": ["560102"]},
    {"n": 8, "name": "Shanti's Kitchen", "address": "Near Agara Lake, HSR Layout, Bengaluru, Karnataka", "lat": 12.9201739, "lng": 77.6418242, "opens": "00:00", "closes": "23:59", "pins": ["560102"]},
    {"n": 9, "name": "Suresh's Kitchen", "address": "HSR Layout Sector 7, Bengaluru, Karnataka", "lat": 12.9095089, "lng": 77.6274591, "opens": "00:00", "closes": "23:59", "pins": ["560102", "560068"]},
    {"n": 10, "name": "Rachna's Kitchen", "address": "Chhatarpur, Madhya Pradesh", "lat": 24.9204657, "lng": 79.5839755, "opens": "00:00", "closes": "23:59", "pins": ["471001"]},
    {"n": 11, "name": "Neha's Kitchen", "address": "South Chhatarpur, Madhya Pradesh", "lat": 24.9105, "lng": 79.5935, "opens": "00:00", "closes": "23:59", "pins": ["471001"]},
    {"n": 12, "name": "Usha's Kitchen", "address": "Mahalaxmi Nagar, Indore, Madhya Pradesh", "lat": 22.7569735, "lng": 75.912106, "opens": "00:00", "closes": "23:59", "pins": ["452010"]},
    {"n": 13, "name": "Vijay's Kitchen", "address": "Near Bombay Hospital, Indore, Madhya Pradesh", "lat": 22.7546725, "lng": 75.9034903, "opens": "00:00", "closes": "23:59", "pins": ["452010"]},
    {"n": 14, "name": "Shantilal's Kitchen", "address": "Mithapur, Patna, Bihar", "lat": 25.599394, "lng": 85.1340436, "opens": "00:00", "closes": "23:59", "pins": ["800001"]},
    {"n": 15, "name": "Pooja's Kitchen", "address": "Kankarbagh, Patna, Bihar", "lat": 25.6018853, "lng": 85.1666591, "opens": "00:00", "closes": "23:59", "pins": ["800020"]},
    {"n": 16, "name": "Rekha's Kitchen", "address": "Rajendra Nagar, Patna, Bihar", "lat": 25.6005216, "lng": 85.1640085, "opens": "00:00", "closes": "23:59", "pins": ["800016"]}
  ]$city$;
  v_menu jsonb := $menu$[
    [1, "Veg Thali", "Thali", true, 135, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/72797868-c7cc-4fd8-84cb-1bef08b1b2d9.jpg", "2 rotis, dal, one sabzi, rice, salad and pickle."],
    [2, "Non Veg Thali", "Thali", false, 225, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/a63bc1be-f4dd-4adb-b616-617a1be7f693.jpg", "2 rotis, home-style chicken curry, dal, rice and salad."],
    [3, "Rajma chawal", "Mini Meals", true, 125, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/10b3ad2c-b01e-408d-ab4d-a45b08507486.png", "Slow-cooked rajma over steamed rice."],
    [4, "Chhole Chawal", "Mini Meals", true, 90, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/1b3f3ceb-3e92-448e-9a91-f7607dd6df8e.jpg", "Punjabi chhole over steamed rice."],
    [5, "Kadhai paneer", "Vegetable", true, 210, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/fcddb4ee-764d-4d29-9f24-8172a574a460.jpg", "Paneer with capsicum and onion in a kadhai masala."],
    [6, "Matar Paneer", "Vegetable", true, 200, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/4eb77556-56c0-43cd-bdfe-9617481208f9.jpg", "Paneer and green peas in a tomato gravy."],
    [7, "Chana Fry", "Vegetable", true, 140, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/e9324f86-2d02-48b2-87c6-cc0cf167249b.jpg", "Dry kala chana with onion and spices."],
    [8, "Mix Veg", "Vegetable", true, 110, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/e2074144-2c10-4262-9988-5486c33745eb.jpg", "Seasonal vegetables, home-style."],
    [9, "Yellow Daal", "Daal", true, 70, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/636f3fbd-deac-4aaf-aac1-105c70778d59.jpg", "Arhar dal with a jeera tadka."],
    [10, "Mix Daal", "Daal", true, 75, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/1e3fe904-4696-4238-b4e6-6efe548591f0.jpg", "Five dals cooked together with a ghee tadka."],
    [11, "Jeera Rice", "Rice", true, 95, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/c13b5527-428c-4d29-b5b5-920068e6ffb9.jpg", "Basmati rice with cumin."],
    [12, "Plain rice", "Rice", true, 80, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/1584d5d8-4326-453e-a361-d893e13646e3.jpg", "Steamed basmati rice."],
    [13, "Butter Roti", "Chapati", true, 12, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/a4fdeda7-9d15-439d-9156-2f301e680d41.jpg", "Whole wheat roti with butter."],
    [14, "Plain roti", "Chapati", true, 8, "https://vpuumnslnionplrxmqlf.supabase.co/storage/v1/object/public/menu/d863e2de-b3d7-4174-a578-c5d4f495ee08/a95072a5-26ce-49b3-be3e-71c53cf95fde.jpg", "Fresh whole wheat roti."]
  ]$menu$;
  v_rcities jsonb := $rc$[
    {"lat": 28.4453686, "lng": 77.0257583},
    {"lat": 28.6305974, "lng": 77.277523},
    {"lat": 25.2003478738389, "lng": 75.83904504776},
    {"lat": 12.9231694, "lng": 77.6516854},
    {"lat": 24.9204657, "lng": 79.5839755},
    {"lat": 22.7569735, "lng": 75.912106},
    {"lat": 25.599394, "lng": 85.1340436}
  ]$rc$;   -- Gurugram, Delhi Laxmi Nagar, Kota, HSR Bengaluru, Chhatarpur MP, Indore, Patna: the first kitchen of each
  v_part text := coalesce(p->>'part', 'both');   -- 'kitchens' or 'riders' seeds one group; anything else seeds both
  v_k jsonb; v_d jsonb; v_kid uuid; v_lat double precision; v_lng double precision; v_n integer; v_j integer; v_i integer; v_cities integer;
begin
  perform setseed(0.42);
  v_cities := jsonb_array_length(v_rcities);
  if v_part in ('both', 'kitchens') then
  for v_k in select value from jsonb_array_elements(v_city) loop
    v_n := (v_k->>'n')::integer;   -- the id comes from the kitchen's own number, so dropping one never moves another
    v_kid := md5('dream-kitchen-' || v_n)::uuid;
    insert into kitchens (id, session_id, name, address, phone, lat, lng, pin_codes, open, active, opens_at, closes_at, radius_m, prep_minutes, synthetic)
    values (v_kid, 'sim', v_k->>'name', v_k->>'address', to_char(9000000000 + v_n, 'FM9999999999'), (v_k->>'lat')::double precision, (v_k->>'lng')::double precision,
            array(select jsonb_array_elements_text(v_k->'pins')), true, true, (v_k->>'opens')::time, (v_k->>'closes')::time, 3000, 20, true)
    on conflict (id) do update set name = excluded.name, address = excluded.address, phone = excluded.phone, lat = excluded.lat, lng = excluded.lng,
      pin_codes = excluded.pin_codes, open = true, active = true, opens_at = excluded.opens_at, closes_at = excluded.closes_at, radius_m = 3000, prep_minutes = 20, synthetic = true;
    for v_d in select value from jsonb_array_elements(v_menu) loop
      v_j := (v_d->>0)::integer;
      insert into menu_items (id, kitchen_id, session_id, name, price_paise, available, category, veg, sort, synthetic, image_url, image_credit, description)
      values (md5('dream-dish-' || v_n || '-' || v_j)::uuid, v_kid, 'sim', v_d->>1, (v_d->>4)::integer * 100, true, v_d->>2, (v_d->>3)::boolean, v_j, true,
              v_d->>5, null, v_d->>6)
      on conflict (id) do update set name = excluded.name, price_paise = excluded.price_paise, available = true, category = excluded.category,
        veg = excluded.veg, sort = excluded.sort, synthetic = true, image_url = excluded.image_url, image_credit = excluded.image_credit, description = excluded.description;
    end loop;
  end loop;
  end if;
  if v_part in ('both', 'riders') then
  for v_i in 1..(v_per * v_cities) loop
    select (value->>'lat')::double precision, (value->>'lng')::double precision into v_lat, v_lng
      from jsonb_array_elements(v_rcities) with ordinality as t(value, ord) where ord = 1 + ((v_i - 1) % v_cities);
    insert into riders (user_id, name, phone, online, lat, lng, updated_at, synthetic)
    values (md5('dream-rider-' || v_i)::uuid, coalesce(v_names[v_i], 'Rider ' || v_i), to_char(9000001000 + v_i, 'FM9999999999'), random() * 100 < v_online,
            v_lat + (random() - 0.5) * 0.01, v_lng + (random() - 0.5) * 0.01, now(), true)
    on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, online = excluded.online, lat = excluded.lat, lng = excluded.lng,
      updated_at = now(), synthetic = true;
  end loop;
  end if;
  return jsonb_build_object('ok', true,
    'kitchens', (select count(*) from kitchens where synthetic), 'kitchens_open', (select count(*) from kitchens where synthetic and open),
    'riders', (select count(*) from riders where synthetic), 'riders_online', (select count(*) from riders where synthetic and online),
    'dishes', (select count(*) from menu_items where synthetic));
end $$;

revoke all on function sim_seed(jsonb) from public, anon, authenticated;
grant execute on function sim_seed(jsonb) to service_role;

-- A drop point for every pin the new kitchens serve (the first kitchen's point). "do nothing": a point that exists, on dev or on prod, is never moved.
insert into pin_points (pin, lat, lng) values
  ('122001', 28.4453686, 77.0257583),
  ('324007', 25.179724, 75.824257),
  ('324008', 25.2003478738389, 75.83904504776),
  ('452010', 22.7569735, 75.912106),
  ('471001', 24.9204657, 79.5839755),
  ('560068', 12.9095089, 77.6274591),
  ('560102', 12.9231694, 77.6516854),
  ('800001', 25.599394, 85.1340436),
  ('800016', 25.6005216, 85.1640085),
  ('800020', 25.6018853, 85.1666591)
on conflict (pin) do nothing;
