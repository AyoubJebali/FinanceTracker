# Data Model

## TypeScript Interfaces

Defined in `src/types/index.ts`.

### Transaction

```ts
interface Transaction {
  id: string;                   // nanoid — primary key
  date: string;                 // ISO 8601 date: "YYYY-MM-DD"
  amount: number;               // positive number (expense or income)
  type: 'income' | 'expense';
  categoryId: string;           // FK → Category.id
  description?: string;         // optional free-text note
  isRecurring: boolean;         // true = this is a recurring seed
  recurringDayOfMonth?: number; // day to use when generating children (1–31)
  recurringParentId?: string;   // FK → Transaction.id of the seed; set on auto-generated children
}
```

### Category

```ts
interface Category {
  id: string;    // stable hardcoded ID (e.g. "cat-rent") or nanoid for user-created
  name: string;
  color: string; // hex color string, e.g. "#6366f1"
  icon: string;  // Lucide icon name, e.g. "Home", "ShoppingCart"
}
```

### Budget

```ts
interface Budget {
  id: string;
  categoryId: string; // FK → Category.id
  monthlyLimit: number;
  month: string;      // "YYYY-MM" format, e.g. "2026-05"
}
```

Uniqueness constraint: one budget per `(categoryId, month)` pair — enforced in `upsertBudget`.

### SavingsGoal

```ts
interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  contributions: {
    date: string;
    amount: number;
    transactionId?: string; // links to the auto-created cat-savings expense transaction
  }[];
  targetDate?: string;    // ISO date: "YYYY-MM-DD"
  completedAt?: string;   // ISO timestamp set by completeGoal()
}
```

The `transactionId` field on each contribution links it to the corresponding `Transaction` in the ledger. When that transaction is deleted, the contribution is automatically removed from the goal (handled in `deleteTransaction`).

### AppData (export container)

```ts
interface AppData {
  transactions: Transaction[];
  budgets:      Budget[];
  categories:   Category[];
  goals:        SavingsGoal[];
}
```

Used only for JSON export/import in Settings. The export file is named `finance-tracker-transactions-YYYY-MM-DD.json`.

---

## Default Categories

Defined in `src/lib/defaultCategories.ts`. These have stable hardcoded IDs that are referenced throughout the app.

| ID | Name | Color | Icon |
|---|---|---|---|
| `cat-rent` | Rent | `#6366f1` | Home |
| `cat-groceries` | Groceries | `#22c55e` | ShoppingCart |
| `cat-transport` | Transport | `#f59e0b` | Car |
| `cat-utilities` | Utilities | `#0ea5e9` | Zap |
| `cat-dining` | Dining | `#f97316` | UtensilsCrossed |
| `cat-entertainment` | Entertainment | `#a855f7` | Tv |
| `cat-health` | Health | `#ec4899` | Heart |
| **`cat-income`** | Income | `#14b8a6` | TrendingUp |
| **`cat-savings`** | Savings | `#10b981` | PiggyBank |
| `cat-other` | Other | `#94a3b8` | MoreHorizontal |

`cat-income` and `cat-savings` are **protected** — the UI blocks their deletion.

---

## Persistence

### localStorage (always active)

- **Key:** `finance-tracker-data`
- **Format:** JSON serialized by Zustand `persist` middleware (version 2)
- **Persisted fields:** `transactions`, `categories`, `budgets`, `goals`, `currency`
- **Not persisted:** `userId` and store actions (functions aren't serializable)
- **Migrations:**
  - v0 → v1: inserts `cat-savings` into `categories` if missing
  - v1 → v2: no structural change; `userId` defaults to `null` via Zustand's state merge

### Supabase (when configured)

When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set in `.env`, Supabase becomes the primary source of truth. Every store mutation also writes to Supabase (fire-and-forget). On login, Supabase data overwrites the local store. See [DATABASE_MIGRATION.md](DATABASE_MIGRATION.md) for setup.

---

## Supabase SQL Schema

The schema is defined by the migrations in `supabase/migrations/`. Apply them in filename order in your Supabase project's SQL Editor before activating credentials (see `docs/DATABASE_MIGRATION.md`).

Key design decisions vs. the TypeScript model:

- Text IDs (`TEXT PRIMARY KEY`) are kept as-is — nanoid strings are valid PostgreSQL PKs.
- `goal_contributions.id` is a server-generated `UUID` (not a nanoid) since contributions are never created client-side with a pre-assigned ID.
- The table is named `user_settings` (not `settings`) to avoid naming conflicts.
- `recurring_parent_id` uses `ON DELETE CASCADE` so deleting a seed transaction automatically removes all its children in the DB. The client store mirrors this behavior in `deleteTransaction`.
- `goal_contributions.transaction_id` uses `ON DELETE SET NULL` — if the linked transaction is deleted, the contribution row remains but its `transaction_id` is nulled. The client store removes the contribution entirely when a transaction is deleted, which is the stricter behavior.
- Row Level Security (RLS) is enabled on every table. All policies use `auth.uid() = user_id` (or a subquery through the parent for `goal_contributions`).

### Field name mapping (TypeScript → SQL)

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

Conversions are handled in `src/lib/supabaseData.ts` (`fromTx`, `toTx`, etc.).

---

## Entity Relationship Diagram

```
auth.users
    │
    ├──< user_settings (1:1)
    │
    ├──< categories
    │         │
    │         ├──< transactions >──┐ (recurring_parent_id self-ref, ON DELETE CASCADE)
    │         │
    │         └──< budgets
    │
    └──< goals
              │
              └──< goal_contributions >── transactions (optional link, ON DELETE SET NULL)
```

---

## Notes

- **IDs**: nanoid generates 21-character URL-safe strings client-side. These are valid `TEXT` primary keys in PostgreSQL.
- **Amounts**: always stored as positive numbers. The `type` field (`income`/`expense`) carries the sign semantics.
- **contributions[]**: the inline array on `SavingsGoal` maps to the `goal_contributions` table in SQL. The `transactionId` field is present in both representations.
- **Default categories**: on first Supabase login, `seedNewUser()` (`src/lib/supabaseData.ts`) inserts all 10 default categories with the user's `user_id`. If the user had existing localStorage data, that data is migrated instead of seeding defaults.
