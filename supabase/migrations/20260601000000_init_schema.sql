-- FinanceTracker schema
-- Run this in your Supabase project's SQL editor (Database → SQL Editor → New query).
-- After running, enable Row Level Security on each table (already included below).

-- ─── transactions ────────────────────────────────────────────────────────────
create table if not exists public.transactions (
  id                    text        primary key,
  user_id               uuid        not null references auth.users(id) on delete cascade,
  date                  text        not null,
  amount                numeric      not null,
  type                  text        not null check (type in ('income', 'expense')),
  category_id           text        not null,
  description           text,
  is_recurring          boolean     not null default false,
  recurring_day_of_month integer,
  recurring_parent_id   text        references public.transactions(id) on delete cascade
);

alter table public.transactions enable row level security;

create policy "users see own transactions"
  on public.transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── categories ──────────────────────────────────────────────────────────────
create table if not exists public.categories (
  id      text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name    text not null,
  color   text not null,
  icon    text not null
);

alter table public.categories enable row level security;

create policy "users see own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── budgets ─────────────────────────────────────────────────────────────────
create table if not exists public.budgets (
  id            text    primary key,
  user_id       uuid    not null references auth.users(id) on delete cascade,
  category_id   text    not null,
  monthly_limit numeric  not null,
  month         text    not null
);

alter table public.budgets enable row level security;

create policy "users see own budgets"
  on public.budgets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── goals ───────────────────────────────────────────────────────────────────
create table if not exists public.goals (
  id            text    primary key,
  user_id       uuid    not null references auth.users(id) on delete cascade,
  name          text    not null,
  target_amount numeric  not null,
  target_date   text,
  completed_at  text
);

alter table public.goals enable row level security;

create policy "users see own goals"
  on public.goals for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── goal_contributions ──────────────────────────────────────────────────────
create table if not exists public.goal_contributions (
  id             uuid    primary key default gen_random_uuid(),
  goal_id        text    not null references public.goals(id) on delete cascade,
  transaction_id text    references public.transactions(id) on delete set null,
  date           text    not null,
  amount         numeric  not null
);

alter table public.goal_contributions enable row level security;

create policy "users see own contributions"
  on public.goal_contributions for all
  using (
    exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = auth.uid()
    )
  );

-- ─── user_settings ───────────────────────────────────────────────────────────
create table if not exists public.user_settings (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'USD'
);

alter table public.user_settings enable row level security;

create policy "users see own settings"
  on public.user_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
