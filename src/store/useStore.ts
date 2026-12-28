import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { nanoid } from 'nanoid';
import type { Transaction, Category, Budget, SavingsGoal } from '../types';
import type { BackupData } from '../lib/backup';
import { DEFAULT_CATEGORIES, missingNewCategories } from '../lib/defaultCategories';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { fetchAllData, seedNewUser, fromTx, fromCat, fromBudget, fromGoal } from '../lib/supabaseData';

const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try { return localStorage.getItem(key); }
    catch { return null; }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        window.dispatchEvent(new CustomEvent('storage-quota-exceeded'));
      }
    }
  },
  removeItem: (key: string): void => {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  },
};

const SAVINGS_CATEGORY_ID = 'cat-savings';
const ID_BATCH_SIZE = 100;

// Bumped on every sign-in attempt and on sign-out, so a slow load for a previous session can't overwrite the current one
let sessionGen = 0;

interface StoreState {
  // Auth
  userId: string | null;
  initialize: (userId: string) => Promise<void>;
  resetForSignOut: () => void;

  // Sync status (not persisted)
  unsyncedIds: string[];
  syncError: string | null;
  dismissSyncError: () => void;

  // Data
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: SavingsGoal[];
  currency: string;

  addTransaction: (t: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, t: Partial<Omit<Transaction, 'id'>>) => void;
  deleteTransaction: (id: string) => void;
  /** Deletes every transaction dated in `month` (YYYY-MM). */
  resetMonth: (month: string) => void;

  addCategory: (c: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, c: Partial<Omit<Category, 'id'>>) => void;
  deleteCategory: (id: string) => void;

  upsertBudget: (b: Omit<Budget, 'id'> & { id?: string }) => void;
  deleteBudget: (id: string) => void;

  addGoal: (g: Omit<SavingsGoal, 'id' | 'contributions'>) => void;
  contributeToGoal: (goalId: string, amount: number, date: string) => void;
  completeGoal: (goalId: string) => void;
  deleteGoal: (goalId: string, opts: { cancelTransactions: boolean; moveToGoalId?: string }) => void;

  seedRecurringTransactions: () => void;
  /** Adds transactions whose id isn't known yet and returns how many were added. */
  importTransactions: (incoming: Transaction[]) => number;
  /** Moves existing transactions to another category. */
  recategorize: (changes: { id: string; categoryId: string }[]) => void;

  setCurrency: (code: string) => void;
  /** Replaces everything with the contents of a backup. */
  restoreBackup: (data: BackupData) => void;
}

type SetFn = (fn: (s: StoreState) => Partial<StoreState>) => void;
type SyncResult = PromiseLike<{ error: { message: string } | null }>;

/**
 * Runs one Supabase write (or a sequence of writes, stopping at the first error)
 * after the optimistic local update has already been applied. Never throws.
 * On failure the local change is kept, the affected ids are marked as unsynced
 * and a dismissable message is shown to the user.
 */
async function syncWrite(set: SetFn, ids: string[], label: string, write: () => SyncResult): Promise<void> {
  try {
    const { error } = await write();
    if (error) throw error;
    set((s) => ({ unsyncedIds: s.unsyncedIds.filter((id) => !ids.includes(id)) }));
  } catch (err) {
    console.error(`[sync] ${label} failed`, err);
    set((s) => ({
      unsyncedIds: [...new Set([...s.unsyncedIds, ...ids])],
      syncError: `Couldn't save ${label} to your account. It is only on this device and may be lost when you sign in again.`,
    }));
  }
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      userId: null,

      initialize: async (userId: string) => {
        if (!supabaseConfigured) return;
        const gen = ++sessionGen;
        try {
          const data = await fetchAllData(userId);
          if (gen !== sessionGen) return;

          if (data.isFirstLogin) {
            // First-ever login — push local data (or defaults) to Supabase
            const local = get();
            await seedNewUser(userId, {
              transactions: local.transactions,
              categories: local.categories,
              budgets: local.budgets,
              goals: local.goals,
              currency: local.currency,
            });
            // Re-fetch so IDs and any DB-generated fields are canonical
            const seeded = await fetchAllData(userId);
            if (gen !== sessionGen) return;
            set({
              userId,
              transactions: seeded.transactions,
              categories: seeded.categories,
              budgets: seeded.budgets,
              goals: seeded.goals,
              currency: seeded.currency,
            });
          } else {
            const added = missingNewCategories(data.categories);
            if (added.length > 0)
              void syncWrite(set, added.map((c) => c.id), 'new categories', () =>
                supabase.from('categories').insert(added.map((c) => fromCat(c, userId))));
            set({
              userId,
              transactions: data.transactions,
              categories: [...data.categories, ...added],
              budgets: data.budgets,
              goals: data.goals,
              currency: data.currency,
            });
          }
        } catch (err) {
          if (gen !== sessionGen) return;
          // Keep the local data and stay local-only: no userId means no writes to Supabase
          console.error('[sync] could not load account data', err);
          set({
            syncError: "Couldn't load your data from your account. Showing data stored on this device; changes won't sync.",
          });
        }
      },

      resetForSignOut: () => {
        sessionGen += 1;
        set({
          userId: null,
          transactions: [],
          categories: DEFAULT_CATEGORIES,
          budgets: [],
          goals: [],
          currency: 'USD',
          unsyncedIds: [],
          syncError: null,
        });
      },

      unsyncedIds: [],
      syncError: null,
      dismissSyncError: () => set({ syncError: null }),

      transactions: [],
      categories: DEFAULT_CATEGORIES,
      budgets: [],
      goals: [],
      currency: 'USD',

      addTransaction: (t) => {
        const { userId } = get();
        const newTx: Transaction = { ...t, id: nanoid() };
        set((s) => ({ transactions: [newTx, ...s.transactions] }));
        if (userId)
          void syncWrite(set, [newTx.id], 'transaction', () =>
            supabase.from('transactions').insert(fromTx(newTx, userId)));
      },

      updateTransaction: (id, t) => {
        const { userId } = get();
        set((s) => ({
          transactions: s.transactions.map((tx) => (tx.id === id ? { ...tx, ...t } : tx)),
        }));
        if (userId) {
          const updated = get().transactions.find((tx) => tx.id === id);
          if (updated)
            void syncWrite(set, [id], 'transaction update', () =>
              supabase.from('transactions').update(fromTx(updated, userId)).eq('id', id).eq('user_id', userId));
        }
      },

      deleteTransaction: (id) => {
        const { userId } = get();
        set((s) => ({
          transactions: s.transactions.filter((tx) => tx.id !== id && tx.recurringParentId !== id),
          goals: s.goals.map((g) => ({
            ...g,
            contributions: g.contributions.filter((c) => c.transactionId !== id),
          })),
        }));
        if (userId) {
          // DB cascade removes recurring children; also clean up orphaned contributions
          void syncWrite(set, [id], 'transaction deletion', async () => {
            // goal_contributions has no user_id column; ownership is enforced by RLS through the goal
            const cleanup = await supabase.from('goal_contributions').delete().eq('transaction_id', id);
            if (cleanup.error) return cleanup;
            return supabase.from('transactions').delete().eq('id', id).eq('user_id', userId);
          });
        }
      },

      resetMonth: (month) => {
        const { userId, transactions, goals } = get();
        const inMonth = new Set(
          transactions.filter((tx) => tx.date.startsWith(`${month}-`)).map((tx) => tx.id)
        );
        if (inMonth.size === 0) return;
        const linkedIds = goals
          .flatMap((g) => g.contributions.map((c) => c.transactionId))
          .filter((id): id is string => !!id && inMonth.has(id));

        set((s) => ({
          // Children of a deleted recurring transaction go too, matching the DB cascade
          transactions: s.transactions.filter(
            (tx) => !inMonth.has(tx.id) && !(tx.recurringParentId && inMonth.has(tx.recurringParentId))
          ),
          goals: s.goals.map((g) => ({
            ...g,
            contributions: g.contributions.filter((c) => !c.transactionId || !inMonth.has(c.transactionId)),
          })),
        }));

        if (userId) {
          const ids = [...inMonth];
          void syncWrite(set, ids, 'month reset', async () => {
            // Ids are sent in the request URL, so work in batches to keep it short
            for (let i = 0; i < linkedIds.length; i += ID_BATCH_SIZE) {
              const res = await supabase.from('goal_contributions').delete()
                .in('transaction_id', linkedIds.slice(i, i + ID_BATCH_SIZE));
              if (res.error) return res;
            }
            for (let i = 0; i < ids.length; i += ID_BATCH_SIZE) {
              const res = await supabase.from('transactions').delete()
                .in('id', ids.slice(i, i + ID_BATCH_SIZE)).eq('user_id', userId);
              if (res.error) return res;
            }
            return { error: null };
          });
        }
      },

      addCategory: (c) => {
        const { userId } = get();
        const newCat: Category = { ...c, id: nanoid() };
        set((s) => ({ categories: [...s.categories, newCat] }));
        if (userId)
          void syncWrite(set, [newCat.id], 'category', () =>
            supabase.from('categories').insert(fromCat(newCat, userId)));
      },

      updateCategory: (id, c) => {
        const { userId } = get();
        set((s) => ({
          categories: s.categories.map((cat) => (cat.id === id ? { ...cat, ...c } : cat)),
        }));
        if (userId)
          void syncWrite(set, [id], 'category update', () =>
            supabase.from('categories').update(c).eq('id', id).eq('user_id', userId));
      },

      deleteCategory: (id) => {
        const { userId } = get();
        set((s) => ({ categories: s.categories.filter((c) => c.id !== id) }));
        if (userId)
          void syncWrite(set, [id], 'category deletion', () =>
            supabase.from('categories').delete().eq('id', id).eq('user_id', userId));
      },

      upsertBudget: (b) => {
        const { userId } = get();
        set((s) => {
          const exists = s.budgets.find(
            (x) => x.categoryId === b.categoryId && x.month === b.month
          );
          if (exists) {
            if (userId)
              void syncWrite(set, [exists.id], 'budget', () =>
                supabase.from('budgets').update({ monthly_limit: b.monthlyLimit }).eq('id', exists.id).eq('user_id', userId));
            return {
              budgets: s.budgets.map((x) =>
                x.id === exists.id ? { ...x, monthlyLimit: b.monthlyLimit } : x
              ),
            };
          }
          const newBudget: Budget = { ...b, id: nanoid() };
          if (userId)
            void syncWrite(set, [newBudget.id], 'budget', () =>
              supabase.from('budgets').insert(fromBudget(newBudget, userId)));
          return { budgets: [...s.budgets, newBudget] };
        });
      },

      deleteBudget: (id) => {
        const { userId } = get();
        set((s) => ({ budgets: s.budgets.filter((b) => b.id !== id) }));
        if (userId)
          void syncWrite(set, [id], 'budget deletion', () =>
            supabase.from('budgets').delete().eq('id', id).eq('user_id', userId));
      },

      addGoal: (g) => {
        const { userId } = get();
        const newGoal: SavingsGoal = { ...g, id: nanoid(), contributions: [] };
        set((s) => ({ goals: [...s.goals, newGoal] }));
        if (userId)
          void syncWrite(set, [newGoal.id], 'goal', () =>
            supabase.from('goals').insert(fromGoal(newGoal, userId)));
      },

      contributeToGoal: (goalId, amount, date) => {
        const { userId } = get();
        const goal = get().goals.find((g) => g.id === goalId);
        const transactionId = nanoid();
        const transaction: Transaction = {
          id: transactionId,
          type: 'expense',
          amount,
          date,
          categoryId: SAVINGS_CATEGORY_ID,
          description: goal ? `Contribution to "${goal.name}"` : 'Savings contribution',
          isRecurring: false,
        };
        set((s) => ({
          goals: s.goals.map((g) =>
            g.id === goalId
              ? { ...g, contributions: [...g.contributions, { date, amount, transactionId }] }
              : g
          ),
          transactions: [transaction, ...s.transactions],
        }));
        if (userId) {
          // Sequential: the contribution row references the transaction, so skip it if the transaction failed
          void syncWrite(set, [transactionId], 'goal contribution', async () => {
            const tx = await supabase.from('transactions').insert(fromTx(transaction, userId));
            if (tx.error) return tx;
            return supabase.from('goal_contributions').insert({
              goal_id: goalId, transaction_id: transactionId, date, amount,
            });
          });
        }
      },

      completeGoal: (goalId) => {
        const { userId } = get();
        const completedAt = new Date().toISOString();
        set((s) => ({
          goals: s.goals.map((g) => (g.id === goalId ? { ...g, completedAt } : g)),
        }));
        if (userId)
          void syncWrite(set, [goalId], 'goal update', () =>
            supabase.from('goals').update({ completed_at: completedAt }).eq('id', goalId).eq('user_id', userId));
      },

      deleteGoal: (goalId, opts) => {
        const { userId } = get();
        const target = get().goals.find((g) => g.id === goalId);
        const txIds = new Set(
          (target?.contributions ?? []).map((c) => c.transactionId).filter(Boolean) as string[]
        );

        set((s) => {
          let { transactions } = s;
          let goals = s.goals.filter((g) => g.id !== goalId);

          if (opts.cancelTransactions) {
            transactions = transactions.filter((tx) => !txIds.has(tx.id));
          } else if (opts.moveToGoalId) {
            goals = goals.map((g) =>
              g.id === opts.moveToGoalId
                ? { ...g, contributions: [...g.contributions, ...(target?.contributions ?? [])] }
                : g
            );
          }
          return { goals, transactions };
        });

        if (userId) {
          // Sequential, and stops at the first failure: deleting the goal before its
          // contributions are moved would cascade-delete them in Supabase.
          void syncWrite(set, [goalId], 'goal deletion', async () => {
            if (opts.cancelTransactions && txIds.size > 0) {
              const res = await supabase.from('transactions').delete().in('id', [...txIds]).eq('user_id', userId);
              if (res.error) return res;
            }
            if (opts.moveToGoalId) {
              // No user_id column on goal_contributions; RLS blocks moving rows onto another user's goal
              const res = await supabase.from('goal_contributions')
                .update({ goal_id: opts.moveToGoalId })
                .eq('goal_id', goalId);
              if (res.error) return res;
            }
            return supabase.from('goals').delete().eq('id', goalId).eq('user_id', userId);
          });
        }
      },

      seedRecurringTransactions: () => {
        const { userId } = get();
        set((s) => {
          const now = new Date();
          const currentYear = now.getFullYear();
          const currentMonth = now.getMonth();

          const seeds = s.transactions.filter((t) => t.isRecurring && !t.recurringParentId);
          const newTransactions: Transaction[] = [];

          for (const seed of seeds) {
            if (seed.recurringEndDate) {
              const [endYear, endMonth] = seed.recurringEndDate.split('-').map(Number);
              if (currentYear > endYear || (currentYear === endYear && currentMonth + 1 > endMonth)) continue;
            }

            const [seedYear, seedMonth] = seed.date.split('-').map(Number);
            // Already there this month, or hasn't started yet
            if (seedYear * 12 + seedMonth - 1 >= currentYear * 12 + currentMonth) continue;

            const alreadySeeded = s.transactions.some((t) => {
              if (t.recurringParentId !== seed.id) return false;
              const [y, m] = t.date.split('-').map(Number);
              return y === currentYear && m - 1 === currentMonth;
            });
            if (alreadySeeded) continue;

            const day = seed.recurringDayOfMonth ?? Number(seed.date.split('-')[2]);
            const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
            const safeDay = Math.min(day, daysInMonth);
            const date = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
            if (seed.recurringEndDate && date > seed.recurringEndDate) continue;

            newTransactions.push({
              id: nanoid(), type: seed.type, amount: seed.amount, date,
              categoryId: seed.categoryId, description: seed.description,
              isRecurring: false, recurringParentId: seed.id,
            });
          }

          if (newTransactions.length === 0) return s;
          if (userId) {
            const ids = newTransactions.map((t) => t.id);
            void syncWrite(set, ids, 'recurring transactions', () =>
              supabase.from('transactions').insert(newTransactions.map((t) => fromTx(t, userId))));
          }
          return { transactions: [...newTransactions, ...s.transactions] };
        });
      },

      importTransactions: (incoming) => {
        const { userId, transactions } = get();
        const seen = new Set(transactions.map((t) => t.id));
        // Also skips ids repeated inside the file itself
        const fresh = incoming.filter((t) => !seen.has(t.id) && seen.add(t.id));
        if (fresh.length === 0) return 0;
        set((s) => ({ transactions: [...fresh, ...s.transactions] }));
        if (userId)
          void syncWrite(set, fresh.map((t) => t.id), 'imported transactions', () =>
            supabase.from('transactions').insert(fresh.map((t) => fromTx(t, userId))));
        return fresh.length;
      },

      recategorize: (changes) => {
        const { userId, transactions } = get();
        const target = new Map(changes.map((c) => [c.id, c.categoryId]));
        const byCategory = new Map<string, string[]>();
        for (const tx of transactions) {
          const categoryId = target.get(tx.id);
          if (categoryId && categoryId !== tx.categoryId)
            byCategory.set(categoryId, [...(byCategory.get(categoryId) ?? []), tx.id]);
        }
        if (byCategory.size === 0) return;
        set((s) => ({
          transactions: s.transactions.map((tx) => ({ ...tx, categoryId: target.get(tx.id) ?? tx.categoryId })),
        }));
        if (userId) {
          void syncWrite(set, [...byCategory.values()].flat(), 'category changes', async () => {
            for (const [categoryId, ids] of byCategory) {
              for (let i = 0; i < ids.length; i += ID_BATCH_SIZE) {
                const res = await supabase.from('transactions').update({ category_id: categoryId })
                  .in('id', ids.slice(i, i + ID_BATCH_SIZE)).eq('user_id', userId);
                if (res.error) return res;
              }
            }
            return { error: null };
          });
        }
      },

      restoreBackup: (data) => {
        const { userId, transactions, categories, budgets, goals } = get();
        const restored = { ...data, categories: [...data.categories, ...missingNewCategories(data.categories)] };
        set(restored);
        if (!userId) return;

        // What the account has but the backup doesn't
        const extra = (before: { id: string }[], after: { id: string }[]) => {
          const keep = new Set(after.map((r) => r.id));
          return before.filter((r) => !keep.has(r.id)).map((r) => r.id);
        };
        const removals = [
          ['transactions', extra(transactions, restored.transactions)],
          ['budgets', extra(budgets, restored.budgets)],
          ['goals', extra(goals, restored.goals)],
          ['categories', extra(categories, restored.categories)],
        ] as const;
        const ids = [...restored.transactions, ...restored.budgets, ...restored.goals].map((r) => r.id);

        void syncWrite(set, ids, 'restored backup', async () => {
          // Contributions have no stable id, so they are written again from scratch
          for (let i = 0; i < goals.length; i += ID_BATCH_SIZE) {
            const res = await supabase.from('goal_contributions').delete()
              .in('goal_id', goals.slice(i, i + ID_BATCH_SIZE).map((g) => g.id));
            if (res.error) return res;
          }
          // Write first and remove last: a failure halfway leaves too much in the account, never too little
          await seedNewUser(userId, restored);
          for (const [table, gone] of removals) {
            for (let i = 0; i < gone.length; i += ID_BATCH_SIZE) {
              const res = await supabase.from(table).delete()
                .in('id', gone.slice(i, i + ID_BATCH_SIZE)).eq('user_id', userId);
              if (res.error) return res;
            }
          }
          return { error: null };
        });
      },

      setCurrency: (code) => {
        const { userId } = get();
        set({ currency: code });
        if (userId)
          void syncWrite(set, [], 'currency setting', () =>
            supabase.from('user_settings').upsert({ user_id: userId, currency: code }));
      },
    }),
    {
      name: 'finance-tracker-data',
      version: 3,
      storage: createJSONStorage(() => safeLocalStorage),
      // Don't persist auth state — managed by Supabase's own session storage
      partialize: (state) => ({
        transactions: state.transactions,
        categories: state.categories,
        budgets: state.budgets,
        goals: state.goals,
        currency: state.currency,
      }),
      migrate: (persisted: unknown, version: number) => {
        const state = persisted as StoreState;
        if (version < 1) {
          const hasSavings = state.categories?.some((c: Category) => c.id === SAVINGS_CATEGORY_ID);
          if (!hasSavings) {
            const savingsCategory = DEFAULT_CATEGORIES.find((c) => c.id === SAVINGS_CATEGORY_ID)!;
            state.categories = [...(state.categories ?? []), savingsCategory];
          }
        }
        if (version < 3 && state.categories)
          state.categories = [...state.categories, ...missingNewCategories(state.categories)];
        return state;
      },
    }
  )
);
