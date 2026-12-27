# Product Requirements Document — FinanceTracker

**Author:** Ayoub Jebali  
**Date:** 2026-05-20  
**Status:** Draft

---

## 1. Problem Statement

Managing monthly finances manually (spreadsheets, notes, memory) makes it hard to spot trends, stay within budget, or work toward savings goals. The goal is a focused, private, browser-based tool that makes it effortless to log money in and out, set budgets, and understand spending at a glance.

---

## 2. Goals

- Log income and expenses quickly with minimal friction.
- Understand where money goes each month via clear charts.
- Catch overspending early by comparing actuals against budgets.
- Track progress toward savings goals.
- Keep all data local — no accounts, no cloud, no privacy trade-offs.

## 3. Non-Goals (v1)

- Bank integrations or automatic transaction import.
- CSV import (manual entry only for v1).
- Mobile native app.
- Multi-currency support.
- Collaboration or shared budgets.
- Authentication or user accounts.

---

## 4. Users

Single user. No auth required. The app is personal and runs entirely in the browser.

---

## 5. Features

### 5.1 Transaction Management

| # | Feature | Details |
|---|---------|---------|
| F1 | Add transaction | Form: date, amount, type (income / expense), category, description (optional), recurring flag |
| F2 | Edit transaction | Inline or modal edit of any field |
| F3 | Delete transaction | With confirmation prompt |
| F4 | Recurring transactions | Mark a transaction as recurring (monthly). Auto-generate entries each month on the same date. |
| F5 | Category management | Preset categories (Rent, Groceries, Transport, Utilities, Dining, Entertainment, Health, Other). User can add or rename categories. |
| F6 | Transaction list | Filterable and sortable table. Filters: month/year, type, category. |

### 5.2 Budget Management

| # | Feature | Details |
|---|---------|---------|
| B1 | Set monthly budget per category | A spending limit in the local currency per category, per month |
| B2 | Budget vs. actual indicator | Visual indicator (progress bar + color) on the dashboard showing spend vs. budget |
| B3 | Overspend alert | Inline warning when a category exceeds its budget |

### 5.3 Savings Goals

| # | Feature | Details |
|---|---------|---------|
| G1 | Create goal | Name, target amount, optional target date |
| G2 | Contribute to goal | Log a contribution (deducted from available balance) |
| G3 | Goal progress | Progress bar: contributed / target, estimated completion date |
| G4 | Mark goal complete | Archive when reached |

### 5.4 Dashboard & Analytics

| # | Feature | Details |
|---|---------|---------|
| A1 | Monthly summary card | Total income, total expenses, net savings for the selected month |
| A2 | Spending breakdown chart | Donut chart — spend by category for the selected month |
| A3 | Budget vs. actual chart | Horizontal bar chart — budgeted vs. spent per category |
| A4 | Top spending categories | Ranked list (category name + amount + % of total spend) |
| A5 | Month selector | Switch the dashboard view between any past or current month |

### 5.5 Data Persistence

| # | Feature | Details |
|---|---------|---------|
| D1 | Local storage | All data persisted in `localStorage` (or IndexedDB if dataset grows large) |
| D2 | Export to JSON | Download all data as a JSON file for backup |
| D3 | Import from JSON | Restore from a previously exported JSON backup |

---

## 6. Pages / Screens

```
/                   → Dashboard (monthly summary + charts)
/transactions       → Full transaction list with filters
/budgets            → Budget setup and budget vs. actual view
/goals              → Savings goals list and detail
/settings           → Category management, data export/import
```

---

## 7. Data Model

```ts
// Core types

type TransactionType = 'income' | 'expense';

interface Category {
  id: string;
  name: string;
  color: string; // for charts
  icon?: string;
}

interface Transaction {
  id: string;
  date: string;          // ISO 8601 date
  amount: number;        // always positive; type determines direction
  type: TransactionType;
  categoryId: string;
  description?: string;
  isRecurring: boolean;
  recurringDayOfMonth?: number; // 1–31
}

interface Budget {
  id: string;
  categoryId: string;
  monthlyLimit: number;
  month: string;         // "YYYY-MM"
}

interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  contributions: { date: string; amount: number }[];
  targetDate?: string;
  completedAt?: string;
}

interface AppData {
  transactions: Transaction[];
  budgets: Budget[];
  categories: Category[];
  goals: SavingsGoal[];
}
```

---

## 8. Tech Stack

| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | React 18 + TypeScript | User's preference; strong ecosystem |
| Build tool | Vite | Fast dev server, minimal config |
| Routing | React Router v6 | Simple client-side routing |
| State / storage | Zustand + localStorage | Lightweight global state, easy persistence |
| Charts | Recharts | React-native charting, good defaults |
| Styling | Tailwind CSS | Rapid UI development, consistent design tokens |
| Date handling | date-fns | Lightweight, tree-shakable |
| Icons | Lucide React | Clean, consistent icon set |

No backend. No database. No auth. Everything runs in the browser.

---

## 9. UX Principles

- **Speed over power** — adding a transaction should take under 10 seconds.
- **Clarity over density** — one key insight per chart; no wall of numbers.
- **Local-first** — the app works offline from day one.
- **No onboarding friction** — land on the dashboard immediately; prompt to add first transaction inline.

---

## 10. Charts Detail

### Donut Chart — Monthly Spending Breakdown
- One slice per category with spend > 0.
- Click a slice to filter the transaction list to that category.
- Center label: total spend for the month.

### Horizontal Bar Chart — Budget vs. Actual
- One row per category that has a budget set.
- Green bar: under budget. Orange: 80–100% used. Red: over budget.
- Shows exact amounts on hover.

### Top Spending Categories
- Ranked list of top 5 categories by amount.
- Each row: category icon, name, amount, % of total.

---

## 11. Recurring Transactions

When a transaction is marked recurring:
- The system checks on app load whether the current month already has an auto-generated entry for that recurring transaction.
- If not, it creates one automatically with the same amount and category.
- User can override or delete the auto-generated instance without affecting future months.

---

## 12. Success Metrics (Personal)

- Can log a transaction in under 10 seconds.
- Dashboard loads and renders all charts within 1 second.
- Zero data loss across browser sessions.
- Can export and re-import data without corruption.

---

## 13. Milestones

| Milestone | Scope |
|-----------|-------|
| M1 — Core | Transaction CRUD, categories, local persistence, transaction list with filters |
| M2 — Analytics | Dashboard with all 3 charts, monthly summary card, month selector |
| M3 — Budgets | Budget setup, budget vs. actual chart, overspend alerts |
| M4 — Goals | Savings goals, contributions, progress tracking |
| M5 — Polish | Monthly recurring transactions, JSON transaction export, responsive layout, empty states |

---

## 14. Decisions Log

| Question | Decision |
|----------|----------|
| Recurring frequency | Monthly only for v1 |
| Export scope | Transactions only (categories, budgets, and goals excluded) |
| Dark mode | Not in v1 — light mode only; dark mode deferred to a future iteration |
