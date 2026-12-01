-- Story #1855: the city of a kitchen, shown on every Admin City row. Backfilled from the address text; the admin form sets it from now on.
alter table kitchens add column if not exists city text;
update kitchens k set city = c
  from unnest(array['Gurugram','Kota','Bengaluru','Patna','Chhatarpur','Hyderabad','Indore','Mumbai','Delhi']) c
  where k.city is null and k.address ilike '%' || c || '%';
