-- Story 5-S21: prove the cook set-up with real logins. Read-only: every line is a select.
-- Test server only (tmxyiz). Run after 001_dish_cook_cards.sql, 002_kitchen_cook_limits.sql and 003_dish_recipe_lines.sql are applied,
-- and after an admin saves Dal Tadka's card for the HSR test kitchen. No password goes in this file.
-- Run each check in that login's own session. Paste the answers into docs/ai-plan/dev-notes.md.

-- check 1: signed in as a kitchen staff account of the HSR test kitchen.
-- expect: 1 row, portions_per_batch 20
select m.name, c.mode, c.portions_per_batch
from dish_cook_cards c join menu_items m on m.id = c.menu_item_id
where m.name = 'Dal Tadka';

-- check 2: signed in as a customer account.
-- expect: 0 rows
select m.name, c.mode, c.portions_per_batch
from dish_cook_cards c join menu_items m on m.id = c.menu_item_id
where m.name = 'Dal Tadka';
