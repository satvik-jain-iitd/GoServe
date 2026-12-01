-- Story #1863: replay only (the CI DB job). Never a migration; dev and prod never run it.
-- 0002 seeds 'GoServe Delhi Kitchen' with no pin code. On prod it had pins before 0022 ran, so 0022's check passed there.
-- On an empty database it has none, and 0022 (kitchens_pin_required) refuses. Give it the pin it needs, then 0022 runs as written.
update kitchens set pin_codes = array['110001'] where id = '11111111-1111-1111-1111-111111111111' and cardinality(pin_codes) = 0;
