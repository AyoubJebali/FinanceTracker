import { supabase } from './supabase';
import { DEFAULT_CATEGORIES } from './defaultCategories';
import type { Transaction, Category, Budget, SavingsGoal } from '../types';

// ─── DB row types ─────────────────────────────────────────────────────────────

interface DbTransaction {
  id: string; user_id: string; date: string; amount: number;
  type: 'income' | 'expense'; category_id: string; description: string | null;
  is_recurring: boolean; recurring_day_of_month: number | null; recurring_parent_id: string | null;
  recurring_end_date: string | null;
}

interface DbCategory {
  id: string; user_id: string; name: string; color: string; icon: string;
}

interface DbBudget {
  id: string; user_id: string; category_id: string; monthly_limit: number; month: string;
}

interface DbGoal {
  id: string; user_id: string; name: string; target_amount: number;
  target_date: string | null; completed_at: string | null;
  goal_contributions: DbContribution[];
}

interface DbContribution {
  id: string; goal_id: string; transaction_id: string | null; date: string; amount: number;
}

// ─── Converters ───────────────────────────────────────────────────────────────

function toTx(r: DbTransaction): Transaction {
  return {
    id: r.id, date: r.date, amount: Number(r.amount), type: r.type,
    categoryId: r.category_id, description: r.description ?? undefined,
    isRecurring: r.is_recurring,
    recurringDayOfMonth: r.recurring_day_of_month ?? undefined,
    recurringParentId: r.recurring_parent_id ?? undefined,
    recurringEndDate: r.recurring_end_date ?? undefined,
  };
}

export function fromTx(tx: Transaction, userId: string): Omit<DbTransaction, never> {
  return {
    id: tx.id, user_id: userId, date: tx.date, amount: tx.amount, type: tx.type,
    category_id: tx.categoryId, description: tx.description ?? null,
    is_recurring: tx.isRecurring,
    recurring_day_of_month: tx.recurringDayOfMonth ?? null,
    recurring_parent_id: tx.recurringParentId ?? null,
    recurring_end_date: tx.recurringEndDate ?? null,
  };
}

function toCat(r: DbCategory): Category {
  return { id: r.id, name: r.name, color: r.color, icon: r.icon };
}

export function fromCat(c: Category, userId: string): DbCategory {
  return { id: c.id, user_id: userId, name: c.name, color: c.color, icon: c.icon };
}

function toBudget(r: DbBudget): Budget {
  return { id: r.id, categoryId: r.category_id, monthlyLimit: Number(r.monthly_limit), month: r.month };
}

export function fromBudget(b: Budget, userId: string): DbBudget {
  return { id: b.id, user_id: userId, category_id: b.categoryId, monthly_limit: b.monthlyLimit, month: b.month };
}

function toGoal(r: DbGoal): SavingsGoal {
  return {
    id: r.id, name: r.name, targetAmount: Number(r.target_amount),
    targetDate: r.target_date ?? undefined, completedAt: r.completed_at ?? undefined,
    contributions: (r.goal_contributions ?? []).map((c) => ({
      date: c.date, amount: Number(c.amount), transactionId: c.transaction_id ?? undefined,
    })),
  };
}

export function fromGoal(g: SavingsGoal, userId: string) {
  return {
    id: g.id, user_id: userId, name: g.name, target_amount: g.targetAmount,
    target_date: g.targetDate ?? null, completed_at: g.completedAt ?? null,
  };
}

// ─── Fetch all data for a user ────────────────────────────────────────────────

export interface FetchedData {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: SavingsGoal[];
  currency: string;
  isFirstLogin: boolean;
}

/** Throws if a Supabase response carries an error, so a failed read is never mistaken for empty data. */
function assertOk(res: { error: { message: string } | null }, what: string): void {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
}

export async function fetchAllData(userId: string): Promise<FetchedData> {
  const [txRes, catRes, budRes, goalRes, settRes] = await Promise.all([
    supabase.from('transactions').select('*').eq('user_id', userId),
    supabase.from('categories').select('*').eq('user_id', userId),
    supabase.from('budgets').select('*').eq('user_id', userId),
    supabase.from('goals').select('*, goal_contributions(*)').eq('user_id', userId),
    // maybeSingle: a brand-new user has no settings row yet, which is not an error
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);
  assertOk(txRes, 'load transactions');
  assertOk(catRes, 'load categories');
  assertOk(budRes, 'load budgets');
  assertOk(goalRes, 'load goals');
  assertOk(settRes, 'load settings');

  const cats = (catRes.data ?? []) as DbCategory[];
  const isFirstLogin = cats.length === 0;

  return {
    transactions: ((txRes.data ?? []) as DbTransaction[]).map(toTx),
    categories: isFirstLogin ? DEFAULT_CATEGORIES : cats.map(toCat),
    budgets: ((budRes.data ?? []) as DbBudget[]).map(toBudget),
    goals: ((goalRes.data ?? []) as DbGoal[]).map(toGoal),
    currency: (settRes.data as { currency?: string } | null)?.currency ?? 'USD',
    isFirstLogin,
  };
}

// ─── Seed a brand-new user's DB with their local data (or defaults) ───────────

export async function seedNewUser(
  userId: string,
  local: { transactions: Transaction[]; categories: Category[]; budgets: Budget[]; goals: SavingsGoal[]; currency: string },
) {
  const cats = local.categories.length > 0 ? local.categories : DEFAULT_CATEGORIES;

  // Upserts keep a retry after a partial failure idempotent; any error aborts the seed
  // so the caller does not treat a half-written account as fully synced.
  assertOk(
    await supabase.from('categories').upsert(cats.map((c) => fromCat(c, userId))),
    'seed categories',
  );
  assertOk(
    await supabase.from('user_settings').upsert({ user_id: userId, currency: local.currency || 'USD' }),
    'seed settings',
  );

  if (local.transactions.length > 0) {
    // Upsert seeds before children (FK constraint)
    const seeds = local.transactions.filter((t) => !t.recurringParentId);
    const children = local.transactions.filter((t) => t.recurringParentId);
    if (seeds.length > 0)
      assertOk(await supabase.from('transactions').upsert(seeds.map((t) => fromTx(t, userId))), 'seed transactions');
    if (children.length > 0)
      assertOk(await supabase.from('transactions').upsert(children.map((t) => fromTx(t, userId))), 'seed transactions');
  }

  if (local.budgets.length > 0) {
    assertOk(
      await supabase.from('budgets').upsert(local.budgets.map((b) => fromBudget(b, userId))),
      'seed budgets',
    );
  }

  for (const goal of local.goals) {
    assertOk(await supabase.from('goals').upsert(fromGoal(goal, userId)), 'seed goals');
    if (goal.contributions.length > 0) {
      assertOk(
        await supabase.from('goal_contributions').insert(
          goal.contributions.map((c) => ({
            goal_id: goal.id, transaction_id: c.transactionId ?? null, date: c.date, amount: c.amount,
          })),
        ),
        'seed goal contributions',
      );
    }
  }
}
