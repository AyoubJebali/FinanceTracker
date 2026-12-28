# FinanceTracker

A personal finance tracker — see what came in, what went out, and where it went.

By default, all data is stored in your browser's `localStorage` and nothing leaves your device. The optional **Supabase sync** (requires sign-in and your Supabase project) sends data off the device.

---

## Features

- **Home** — flexible spending day by day against earlier months, which categories went up or down, and what small purchases add up to
- **Transactions** — search, filter, add, edit and delete; import a JSON statement file; reset the current month
- **Budgets** — a monthly limit per category, with one click to reuse earlier limits
- **Settings** — currency, categories, and a full backup you can restore
- **Repeating transactions** — mark any transaction as monthly and it is added automatically
- Works on phones and desktops

---

## Tech Stack

| Layer | Library / Tool |
|---|---|
| Framework | React 19 |
| Language | TypeScript 6 |
| Build | Vite 8 |
| Routing | React Router v7 |
| State | Zustand 5 (persisted to `localStorage`) |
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
| `npm run test:e2e` | Run browser smoke and accessibility tests (first time: `npx playwright install chromium`) |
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
