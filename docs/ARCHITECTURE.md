# Architecture

## Overview

FinanceTracker is a single-page React application that works in two modes:

- **Local-only mode** (default): All data lives in `localStorage` under the key `finance-tracker-data`. No backend, no auth, no network calls beyond the optional AI Insights feature.
- **Supabase-backed mode**: When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, the app requires authentication and syncs all data to a Supabase (PostgreSQL) backend. On first login, existing localStorage data is automatically migrated to Supabase.

The `supabaseConfigured` flag (`src/lib/supabase.ts`) controls which mode is active. The auth guard (`AuthGuard`) is a no-op when Supabase is not configured, so the app always works locally without credentials.

---

## Data Flow

### Local-only mode

```
User interaction
      │
      ▼
React page/component
      │  calls action
      ▼
Zustand store (src/store/useStore.ts)
      │  partialize + persist middleware
      ▼
localStorage ("finance-tracker-data")
```

### Supabase-backed mode (when configured)

```
User interaction
      │
      ▼
React page/component
      │  calls action
      ▼
Zustand store (src/store/useStore.ts)
      │  ├── persist middleware → localStorage  (cache / offline fallback)
      │  └── fire-and-forget Supabase write    (primary source of truth)
      ▼
Supabase (PostgreSQL + Auth)
```

On login, `initialize(userId)` fetches all data from Supabase and overwrites the local Zustand state. Every subsequent mutation updates local state synchronously and writes to Supabase asynchronously (optimistic). Components never access Supabase directly.

---

## Routing

Six routes nested under `AppLayout`, protected by `AuthGuard`:

```
BrowserRouter
└── AuthProvider
    ├── /auth            → AuthPage          (public — login / sign-up)
    └── AuthGuard
        └── AppLayout (src/components/layout/AppLayout.tsx)
            ├── /                → DashboardPage
            ├── /transactions    → TransactionsPage
            ├── /budgets         → BudgetsPage
            ├── /goals           → GoalsPage
            ├── /trends          → TrendsPage
            └── /settings        → SettingsPage
```

React Router v7 with `BrowserRouter` (HTML5 history mode). The web server must serve `index.html` for every route. See [DEPLOYMENT.md](DEPLOYMENT.md) for nginx config.

`AuthGuard` short-circuits to `<Outlet />` when Supabase is not configured, keeping the app fully usable without credentials.

---

## Auth Layer

**Files:**
- `src/lib/supabase.ts` — Supabase client singleton; exports `supabase` and `supabaseConfigured`
- `src/lib/supabaseData.ts` — DB row converters (camelCase ↔ snake_case) and `fetchAllData` / `seedNewUser`
- `src/contexts/AuthContext.tsx` — provides `{ user, loading, configured, signOut }` via `useAuth()`
- `src/pages/AuthPage.tsx` — combined login / sign-up form (email + password)
- `src/components/ui/AuthGuard.tsx` — renders `<Outlet />` if authenticated, redirects to `/auth` otherwise

`AuthContext` subscribes to `supabase.auth.onAuthStateChange`. When a user signs in it calls `store.initialize(userId)`; on sign-out it calls `store.resetForSignOut()`.

---

## State Management

**File:** `src/store/useStore.ts`

One Zustand store holds all app state. It is wrapped with `persist` middleware (version 2) so state survives page reloads. The `partialize` option excludes `userId` and action functions from serialization.

### State shape

```ts
{
  // Auth
  userId:   string | null;   // null when not authenticated / Supabase not configured

  // Data
  transactions: Transaction[];
  categories:   Category[];      // seeded with DEFAULT_CATEGORIES on first load
  budgets:      Budget[];
  goals:        SavingsGoal[];
  currency:     string;          // ISO 4217 code, e.g. "USD"
}
```

### Actions by domain

**Auth**
- `initialize(userId)` — async; fetches all data from Supabase for this user. On first login, migrates local localStorage data to Supabase automatically.
- `resetForSignOut()` — clears userId, resets all data to defaults

**Transactions**
- `addTransaction(t)` — prepends a new transaction (id assigned by nanoid)
- `updateTransaction(id, partial)` — merges partial update
- `deleteTransaction(id)` — removes by id; also removes all child recurring transactions (those with `recurringParentId === id`) and cleans up any goal contributions linked to this transaction

**Categories**
- `addCategory(c)` — appends; id assigned by nanoid
- `updateCategory(id, partial)`
- `deleteCategory(id)` — the UI guards against deleting `cat-income` and `cat-savings`

**Budgets**
- `upsertBudget(b)` — finds existing budget for `(categoryId, month)` and updates its limit, or inserts a new one
- `deleteBudget(id)`

**Goals**
- `addGoal(g)` — creates a goal with an empty `contributions` array
- `contributeToGoal(goalId, amount, date)` — see [Goal Contributions](#goal-contributions) below
- `completeGoal(goalId)` — sets `completedAt` to the current timestamp
- `deleteGoal(goalId, opts)` — see [Goal Deletion](#goal-deletion) below

**Utility**
- `seedRecurringTransactions()` — see [Recurring Transactions](#recurring-transactions) below
- `importTransactions(incoming[])` — deduplicates by `id`, prepends new entries
- `setCurrency(code)` — stores the ISO currency code; syncs to `user_settings` in Supabase when authenticated

### Persistence & Migration

- Key: `"finance-tracker-data"`, version: `2`
- `partialize` persists only `{ transactions, categories, budgets, goals, currency }` — auth state is managed by Supabase's own session storage
- Migration v0→v1: inserts `cat-savings` into `categories` if missing
- Migration v1→v2: no-op (adds `userId: null` default — handled by Zustand's merge)

---

## Recurring Transactions

Called once on app load by `AppLayout` (tracked with a `useRef` to prevent double-invocation in React StrictMode).

**Logic in `seedRecurringTransactions()`:**

1. Find all *seed* transactions: `isRecurring === true` AND `recurringParentId` is absent.
2. Skip a seed if its own date is already in the current month (it is this month's entry).
3. Skip a seed if a child with `recurringParentId === seed.id` already exists for the current month.
4. Otherwise, create a child transaction for the current month using `recurringDayOfMonth` (or the seed's original day), clamped to the last day of the month. Uses UTC year/month to avoid timezone off-by-one.

Child transactions have `isRecurring: false` and `recurringParentId` pointing to the seed.

The recurring checkbox in `TransactionForm` is disabled for child transactions (those with `recurringParentId` set), preventing accidental creation of a new series.

---

## Goal Contributions

`contributeToGoal(goalId, amount, date)` does two things atomically:

1. Appends `{ date, amount, transactionId }` to `SavingsGoal.contributions`.
2. Creates an **expense** `Transaction` in the `cat-savings` category with description `Contribution to "<goal name>"`, using the same `transactionId`.

The `transactionId` link means that deleting the associated transaction also removes the contribution from the goal (handled in `deleteTransaction`). Without this link, the goal balance would stay inflated after the transaction was deleted.

When authenticated, both the transaction insert and the `goal_contributions` row are written to Supabase sequentially in a fire-and-forget async IIFE.

---

## Goal Deletion

`deleteGoal(goalId, opts)` supports three modes, selected by the user in a dialog:

| `opts` | Behavior |
|---|---|
| `{ cancelTransactions: false }` | Delete the goal; linked contribution transactions remain in the ledger under `cat-savings` |
| `{ cancelTransactions: true }` | Delete the goal and also delete all linked expense transactions |
| `{ cancelTransactions: false, moveToGoalId: id }` | Move all contributions to another goal before deleting this one |

---

## Special Category IDs

Two category IDs are hard-coded throughout the app and must never be changed:

| ID | Purpose |
|---|---|
| `cat-income` | The only valid category for income-type transactions. TransactionForm filters categories by type; income transactions always land here. |
| `cat-savings` | Used for goal contribution transactions. The store references `SAVINGS_CATEGORY_ID = 'cat-savings'` directly. |

Both are protected from deletion in the Settings UI.

---

## AI Insights

**File:** `src/lib/aiInsights.ts`

Sends the last 3 months of aggregated financial data to Claude (claude-haiku) via the Anthropic Messages API and streams 4 numbered insights back to the UI.

- The API key is stored in `localStorage` under `ft-claude-api-key` — outside the Zustand persist store so it is never exported with app data.
- `DEMO_KEY = 'demo'` bypasses the real API and streams 8 canned text chunks locally, useful for testing the UI without an API key.

---

## Component Tree

```
App
├── AuthProvider
└── Routes
    ├── /auth → AuthPage
    └── AuthGuard
        └── AppLayout
            ├── Sidebar                        (navigation + sign-out)
            └── Outlet
                ├── DashboardPage
                │   ├── SpendingDonutChart
                │   └── CategoryBarChart
                ├── TransactionsPage
                │   └── TransactionForm        (add / edit)
                ├── BudgetsPage
                ├── GoalsPage
                ├── TrendsPage
                └── SettingsPage
```

Charts are purely presentational — they receive pre-aggregated data from their parent pages.

---

## Key Files

| Path | Role |
|---|---|
| `src/store/useStore.ts` | Single source of truth; all state and mutations; Supabase sync |
| `src/types/index.ts` | TypeScript interfaces for all domain objects |
| `src/lib/supabase.ts` | Supabase client singleton; `supabaseConfigured` flag |
| `src/lib/supabaseData.ts` | DB row converters, `fetchAllData`, `seedNewUser` |
| `src/lib/defaultCategories.ts` | Hardcoded default categories with stable IDs |
| `src/lib/currencies.ts` | Static list of 14 supported currencies |
| `src/lib/aiInsights.ts` | Claude API integration + demo mode |
| `src/hooks/useCurrency.ts` | Resolves currency code → symbol and format helpers |
| `src/contexts/AuthContext.tsx` | Auth state; bridges Supabase session → store |
| `src/components/layout/AppLayout.tsx` | Shell; triggers `seedRecurringTransactions` on mount |
| `src/components/ui/AuthGuard.tsx` | Route protection; no-op when Supabase not configured |
| `src/pages/AuthPage.tsx` | Combined login / sign-up form |
| `src/App.tsx` | Router setup; mounts AuthProvider |
| `supabase/migrations/` | Versioned PostgreSQL migrations (baseline schema, RLS policies, sync fixes) |
