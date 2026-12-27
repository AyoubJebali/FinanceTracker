# Supabase Setup Guide

FinanceTracker supports an optional Supabase backend for authentication and multi-device sync. Without Supabase credentials the app runs entirely in local-only mode (`localStorage`). Activating Supabase requires three steps: create a project, run the migrations, add credentials.

---

## Prerequisites

- A Supabase project — create one at [supabase.com](https://supabase.com)
- Node.js 20+ and npm

---

## Step 1 — Run the Migrations

The database schema is versioned in `supabase/migrations/`. Apply the files in filename order. Each file runs once per project:

1. `20260601000000_init_schema.sql`: the baseline tables, RLS, and policies.
2. `20261222000000_fix_sync_schema.sql`: adds `transactions.recurring_end_date` and scopes the `categories` primary key to `(user_id, id)`, so each account can have its own copy of the default categories.

To apply them, either paste each file into **Database → SQL Editor → New query** in that order, or use the Supabase CLI (`supabase db push`).

Then confirm all 6 tables appear in **Table Editor**: `transactions`, `categories`, `budgets`, `goals`, `goal_contributions`, `user_settings`.

Databases created from the old `supabase/schema.sql` (before these migrations) need `20261222000000_fix_sync_schema.sql` only.

The schema includes:
- All table definitions with correct types and constraints
- `ON DELETE CASCADE` for child records (recurring transactions, budgets, goals, contributions)
- Row Level Security (RLS) enabled on every table
- RLS policies that restrict each user to their own rows via `auth.uid() = user_id`

---

## Step 2 — Add Credentials

Fill in the placeholder values in `.env` at the project root:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Get these from: **Supabase dashboard → Project Settings → API**.

> The anon key is the public key — it is intentionally safe to include in frontend code and the built JS bundle. Do not use the `service_role` key in this file.

`.env` is gitignored. For production builds, set the same variables in your CI environment or create `.env.production` locally before running `npm run build`.

---

## Step 3 — Restart the Dev Server

```bash
npm run dev
```

On next page load the app will detect the credentials, show the `/auth` login page, and require sign-in before displaying the dashboard.

---

## How It Works

### On first login

`AuthContext` calls `store.initialize(userId)`, which calls `fetchAllData(userId)` in `src/lib/supabaseData.ts`. If Supabase returns no categories (brand new account), `seedNewUser()` automatically migrates any existing localStorage data to Supabase — transactions, categories, budgets, goals, and currency settings — before reloading from the database. If localStorage is also empty, the 10 default categories are seeded.

### On subsequent logins

Supabase data is fetched and overwrites the local Zustand store. localStorage continues to act as a cache between page loads but Supabase is always the source of truth when authenticated.

### Mutations

Every store action (add, update, delete) updates local Zustand state synchronously (so the UI is instant), then awaits the Supabase write. If a write fails, the local change is kept, the affected item is marked as unsynced, and a dismissable banner tells the user. Failed writes are not retried, so the change may be lost when the user signs in again and local state is replaced by the server copy.

### Sign-out

`store.resetForSignOut()` clears all in-memory data and resets to defaults. The user is redirected to `/auth`.

---

## Supabase Auth Settings

By default, Supabase requires email confirmation before a new account can log in. For development you can disable this:

**Supabase dashboard → Authentication → Providers → Email → "Confirm email"** → toggle off.

For production, leave email confirmation enabled.

---

## Field Name Mapping

The TypeScript model uses camelCase; Supabase tables use snake_case. All conversion is handled in `src/lib/supabaseData.ts`.

| TypeScript | SQL column |
|---|---|
| `categoryId` | `category_id` |
| `monthlyLimit` | `monthly_limit` |
| `isRecurring` | `is_recurring` |
| `recurringDayOfMonth` | `recurring_day_of_month` |
| `recurringParentId` | `recurring_parent_id` |
| `targetAmount` | `target_amount` |
| `targetDate` | `target_date` |
| `completedAt` | `completed_at` |

---

## Disabling Supabase (reverting to local-only)

Remove or blank out the two `VITE_SUPABASE_*` variables in `.env` and restart the dev server. `supabaseConfigured` will be `false`, `AuthGuard` becomes a transparent pass-through, and the app works exactly as it did before auth was added.

---

## Current State

| Feature | Status |
|---|---|
| Email / password auth | Done — `src/pages/AuthPage.tsx` |
| Route protection (`AuthGuard`) | Done — transparent no-op without credentials |
| Data fetch on login | Done — `store.initialize()` |
| First-login local→Supabase migration | Done — `seedNewUser()` |
| Per-mutation Supabase sync | Done — writes are awaited; failures keep the local change and show a banner |
| Sign-out with state reset | Done |
| Server-side recurring transaction seeding | Not implemented — still runs client-side on app load |
| Offline retry queue | Not implemented — unsynced changes are not retried and may be lost on next sign-in |
