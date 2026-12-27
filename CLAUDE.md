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
```

## Architecture

Single-page React + TypeScript app. Data is persisted to `localStorage` in local-only mode, or synced to Supabase when credentials are configured.

**Auth** — optional Supabase auth (`src/contexts/AuthContext.tsx`). Requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` env vars. When not configured, `AuthGuard` (`src/components/ui/AuthGuard.tsx`) lets the app run in local-only mode with no login required.

**State management** — one Zustand store (`src/store/useStore.ts`) holds all app state: `transactions`, `categories`, `budgets`, `goals`, and `currency`. The store is persisted to `localStorage` under the key `finance-tracker-data` (schema version 2). Every mutation syncs to Supabase if a `userId` is present, otherwise operates locally only.

**Routing** — React Router v7, six routes all nested under `AppLayout` (wrapped by `AuthGuard`):
- `/` → Dashboard
- `/transactions` → Transaction list with filters
- `/budgets` → Budget setup and vs-actual view
- `/goals` → Savings goals
- `/trends` → Multi-chart trend analysis (new)
- `/settings` → Category management and JSON export/import
- `/auth` → Login / sign-up page (outside the guard)

**Core types** (`src/types/index.ts`) — `Transaction`, `Category`, `Budget`, `SavingsGoal`, `AppData`. Transactions carry `isRecurring` / `recurringParentId` / `recurringDayOfMonth` fields. Recurring logic runs via `seedRecurringTransactions()` called on app load.

**Supabase sync** (`src/lib/supabase.ts`, `src/lib/supabaseData.ts`) — all store mutations fire optimistic local updates then async Supabase writes. On first login, local data (or defaults) is seeded to Supabase; on subsequent logins, remote data replaces local state.

**Goal contributions** are recorded both as a `SavingsGoal` contribution entry and as an expense `Transaction` in the `cat-savings` category.

**AI Insights** (`src/lib/aiInsights.ts`) — calls the Anthropic API (`claude-haiku-4-5-20251001`) to stream 4 actionable spending insights. API key stored in `localStorage` under `ft-claude-api-key` via `src/hooks/useApiKey.ts`. Use `DEMO_KEY = 'demo'` to get mock streamed output without a real key.

**Currency** — stored as a code string in the store; the `useCurrency` hook (`src/hooks/useCurrency.ts`) resolves it to symbol/format helpers from `src/lib/currencies.ts`.

**Aggregations** (`src/lib/aggregations.ts`) — `getMonthlyTotals`, `getCategoryMonthlyTotals`, `getLastNMonths`, `formatMonthLabel` — shared helpers used by charts and AI insights.

**Charts** — Recharts. `SpendingDonutChart`, `CategoryBarChart`, `TrendLineChart`, and `SavingsRateChart` live in `src/components/charts/`.

**Styling** — Tailwind CSS v4 (via `@tailwindcss/vite` plugin). No separate config file; Tailwind 4 uses CSS-first configuration.

**Default categories** are defined in `src/lib/defaultCategories.ts` with stable hard-coded IDs (e.g. `cat-savings`, `cat-income`). The `cat-savings` ID is special: it is referenced directly in the store for goal contributions.

**Tests** — Vitest with jsdom. Test files co-located under `src/lib/` and `src/store/` (`.test.ts` / `.edge.test.ts`).
