# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # start dev server (Vite HMR)
npm run build     # type-check then bundle to dist/
npm run lint      # ESLint across all TS/TSX files
npm run preview   # serve the dist/ build locally
npm run test      # run Vitest test suite once
npm run test:watch  # run Vitest in watch mode
npm run test:e2e    # Playwright smoke and accessibility tests against a production build
```

## Architecture

Single-page React + TypeScript app. Data is persisted to `localStorage` in local-only mode, or synced to Supabase when credentials are configured.

**Auth** — optional Supabase auth (`src/contexts/AuthContext.tsx`). Requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` env vars. When not configured, `AuthGuard` (`src/components/ui/AuthGuard.tsx`) lets the app run in local-only mode with no login required.

**State management** — one Zustand store (`src/store/useStore.ts`) holds all app state: `transactions`, `categories`, `budgets`, `goals`, and `currency`. The store is persisted to `localStorage` under the key `finance-tracker-data` (schema version 3). Every mutation syncs to Supabase if a `userId` is present, otherwise operates locally only.

**Routing** — React Router v7, four pages nested under `AppLayout` (wrapped by `AuthGuard`):
- `/` → Home: spending pace against earlier months, category changes, small purchases
- `/transactions` → Transaction list with search, filter, import and month reset
- `/budgets` → Monthly limit per category
- `/settings` → Currency, categories, JSON export/import
- `/auth` → Login, sign-up and forgotten password (outside the guard)
- `/reset-password` → Choose a new password, opened from the reset email (outside the guard)

The viewed month is shared between pages through `src/store/useMonth.ts` (not persisted).

**Core types** (`src/types/index.ts`) — `Transaction`, `Category`, `Budget`, `SavingsGoal`, `AppData`. Transactions carry `isRecurring` / `recurringParentId` / `recurringDayOfMonth` fields. Recurring logic runs via `seedRecurringTransactions()` called on app load.

**Supabase sync** (`src/lib/supabase.ts`, `src/lib/supabaseData.ts`) — all store mutations fire optimistic local updates then async Supabase writes. On first login, local data (or defaults) is seeded to Supabase; on subsequent logins, remote data replaces local state.

**Spending rules** (`src/lib/spending.ts`) — Transfers and Savings are never counted as income or spending. Rent, Utilities, Bills and repeating transactions are fixed costs; everything else is flexible, and only flexible spending is compared between months. The baseline is last month, or the average of the last three once all three have data.

**Backups** (`src/lib/backup.ts`) — Export saves everything. Import accepts a backup (replaces all data after confirmation) or a plain JSON list of transactions (adds to it). When signed in, a restore writes the backup first and removes leftovers last.

**Goals** — the Goals page was removed, but goals stay in the store, `localStorage` and Supabase so existing data isn't lost.

**Amount input** — text fields parsed by `src/lib/parseAmount.ts`, which accepts both `3.50` and `3,50`.

**Currency** — stored as a code string in the store; the `useCurrency` hook (`src/hooks/useCurrency.ts`) resolves it to symbol/format helpers from `src/lib/currencies.ts`.

**Styling** — Tailwind CSS v4 (via `@tailwindcss/vite` plugin). No separate config file; Tailwind 4 uses CSS-first configuration.

**Default categories** are defined in `src/lib/defaultCategories.ts` with stable hard-coded IDs (e.g. `cat-savings`, `cat-income`). The `cat-savings` ID is special: it is referenced directly in the store for goal contributions.

**Tests** — Vitest with jsdom. Test files co-located under `src/lib/` and `src/store/` (`.test.ts` / `.edge.test.ts`).
