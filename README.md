# FinanceTracker

A personal finance tracker — track income, expenses, budgets, and savings goals.

By default, all data is stored in your browser's `localStorage` and nothing leaves your device. Two optional features send data off the device: **Supabase sync** (requires sign-in and your Supabase project) and **AI Insights** (sends a spending summary to the Anthropic API when you add your own API key).

---

## Features

- **Dashboard** — monthly summary (income, expenses, net savings), spending donut chart, budget-vs-actual bar chart, overspend alerts, recent transactions, a calendar heatmap, and on-demand AI Insights
- **Transactions** — full list with filters (month, type, category), sortable columns, and inline add/edit/delete
- **Budgets** — per-category monthly limits with live progress bars and overspend detection
- **Savings Goals** — track progress toward goals; contributions automatically create expense transactions for a complete ledger
- **Trends** — multi-chart analysis of spending and savings over time
- **Adviser** — streamed allocation and savings advice based on your risk profile and spending (uses the Anthropic API; see [AI features](#ai-features))
- **Settings** — manage categories (name, color, icon), change currency, export/import data as JSON, and store your API key
- **Recurring transactions** — mark any transaction as recurring; a child is auto-generated each month on app load

---

## AI Features

AI Insights (Dashboard) and the Adviser page call the Anthropic API directly from your browser, using `claude-haiku-4-5-20251001`. Your API key is stored only in `localStorage` (key `ft-claude-api-key`) and is set in **Settings**.

- Enter your own Anthropic API key to get live responses.
- Enter the literal value `demo` as the key to see mock streamed output without any network call or cost.

---

---

## Tech Stack

| Layer | Library / Tool |
|---|---|
| Framework | React 19 |
| Language | TypeScript 6 |
| Build | Vite 8 |
| Routing | React Router v7 |
| State | Zustand 5 (persisted to `localStorage`) |
| Charts | Recharts 3 |
| Styling | Tailwind CSS v4 (CSS-first, no config file) |
| Icons | Lucide React |
| Dates | date-fns 4 |
| IDs | nanoid 5 |

---

## Quick Start

```bash
git clone <repo-url>
cd FinanceTracker
npm install
npm run dev        # http://localhost:5173
```

No `.env` file is needed to run the app. Without one, it runs in local-only mode with no login.

### Optional: Supabase sync

To enable sign-in and cloud sync, copy the example env file and add your project's credentials:

```bash
cp .env.example .env
# then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
```

Apply the SQL in `supabase/migrations/` to your project. See [docs/DATABASE_MIGRATION.md](docs/DATABASE_MIGRATION.md) for the full steps.

---

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Start dev server with Vite HMR |
| `npm run build` | Type-check + bundle to `dist/` |
| `npm run lint` | Run ESLint across all TS/TSX files |
| `npm run test` | Run the Vitest test suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run preview` | Serve the `dist/` build locally |

---

## Documentation

| Document | Description |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | App architecture, data flow, routing, and key patterns |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | TypeScript types, default categories, and future SQL schema |
| [docs/DATABASE_MIGRATION.md](docs/DATABASE_MIGRATION.md) | Step-by-step guide for migrating to Supabase |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Self-hosting on a VPS with nginx and SSL |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Dev setup, conventions, and how to extend the app |

---

## Roadmap

- [ ] Supabase backend (PostgreSQL + Auth) — see [DATABASE_MIGRATION.md](docs/DATABASE_MIGRATION.md)
- [ ] VPS self-hosting — see [DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [ ] Dark mode
- [ ] Multi-currency transactions
