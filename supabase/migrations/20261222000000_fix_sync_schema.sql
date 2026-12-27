-- Migration: fix schema drift that blocks Supabase sync.
--
-- 1. The app writes recurring_end_date on every transaction (src/lib/supabaseData.ts, fromTx),
--    but the initial schema never created the column.
-- 2. categories used id as its only primary key. Default category ids (cat-rent, cat-income, ...)
--    are shared by every account (src/lib/defaultCategories.ts), so the second account's seed
--    collided with the first account's rows. The key is scoped per user instead.
--
-- Safe on existing data: no table has a foreign key to categories.id, and the old key already
-- guaranteed unique ids, so the composite key cannot fail on existing rows.

begin;

alter table public.transactions
  add column if not exists recurring_end_date text;

alter table public.categories
  drop constraint if exists categories_pkey;

alter table public.categories
  add constraint categories_pkey primary key (user_id, id);

commit;
