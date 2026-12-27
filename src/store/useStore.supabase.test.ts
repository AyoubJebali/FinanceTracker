/**
 * Tests for Supabase write-failure behavior (C1):
 * When a Supabase write fails, the store must:
 *   1. Keep the optimistic local change.
 *   2. Add the affected id(s) to unsyncedIds.
 *   3. Set syncError to a non-null message.
 * Local-only mode (no userId) must be unaffected.
 *
 * Uses a mocked supabase client that returns { error } on every operation.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from './useStore';
import { DEFAULT_CATEGORIES } from '../lib/defaultCategories';

// ---------------------------------------------------------------------------
// Supabase mock — every write returns { error }
// ---------------------------------------------------------------------------
vi.mock('../lib/supabase', () => {
  function makeFailing() {
    const result = { data: null, error: { message: 'DB write failed (test)' } };
    // The object is thenable so `await builder` or any chain resolves with result.
    // Every fluent method (insert, update, delete, eq, in, upsert...) returns the
    // same object for further chaining.
    const q: Record<string, unknown> = {
      then(resolve: (v: typeof result) => unknown) {
        return Promise.resolve(result).then(resolve);
      },
    };
    const fluent = () => q;
    ['insert', 'update', 'delete', 'upsert', 'select', 'eq', 'neq', 'in', 'maybeSingle'].forEach(
      (method) => { q[method] = fluent; },
    );
    return q;
  }

  return {
    supabaseConfigured: true,
    supabase: {
      from: vi.fn().mockImplementation(() => makeFailing()),
    },
  };
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const reset = () => {
  localStorage.clear();
  useStore.setState({
    transactions: [],
    categories: DEFAULT_CATEGORIES,
    budgets: [],
    goals: [],
    currency: 'USD',
    userId: null,
    unsyncedIds: [],
    syncError: null,
  });
};

/** Let all queued microtasks and one timer tick drain (syncWrite is async). */
const flush = () => new Promise<void>((r) => setTimeout(r, 0));

/** Set a test userId so Supabase code paths are taken. */
const withUser = () => {
  useStore.setState({ userId: 'test-user-id' });
};

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(reset);

// ---------------------------------------------------------------------------
// addTransaction — Supabase write failure
// ---------------------------------------------------------------------------

describe('addTransaction — Supabase write failure', () => {
  it('keeps the transaction in local state after a failed write', async () => {
    withUser();
    useStore.getState().addTransaction({
      type: 'expense', amount: 42, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    await flush();

    const { transactions } = useStore.getState();
    expect(transactions).toHaveLength(1);
    expect(transactions[0].amount).toBe(42);
  });

  it('adds the transaction id to unsyncedIds on failure', async () => {
    withUser();
    useStore.getState().addTransaction({
      type: 'expense', amount: 42, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    await flush();

    const { transactions, unsyncedIds } = useStore.getState();
    expect(unsyncedIds).toContain(transactions[0].id);
  });

  it('sets syncError to a non-null string on failure', async () => {
    withUser();
    useStore.getState().addTransaction({
      type: 'expense', amount: 99, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    await flush();

    expect(useStore.getState().syncError).not.toBeNull();
    expect(typeof useStore.getState().syncError).toBe('string');
  });
});

// ---------------------------------------------------------------------------
// updateTransaction — Supabase write failure
// ---------------------------------------------------------------------------

describe('updateTransaction — Supabase write failure', () => {
  it('keeps the updated value in local state after a failed write', async () => {
    // Add without userId so the initial insert goes local-only, then set userId for the update
    useStore.getState().addTransaction({
      type: 'expense', amount: 100, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    const id = useStore.getState().transactions[0].id;

    withUser();
    useStore.getState().updateTransaction(id, { amount: 200 });
    await flush();

    expect(useStore.getState().transactions[0].amount).toBe(200);
  });

  it('adds the id to unsyncedIds on update failure', async () => {
    useStore.getState().addTransaction({
      type: 'expense', amount: 100, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    const id = useStore.getState().transactions[0].id;

    withUser();
    useStore.getState().updateTransaction(id, { amount: 200 });
    await flush();

    expect(useStore.getState().unsyncedIds).toContain(id);
  });
});

// ---------------------------------------------------------------------------
// deleteTransaction — Supabase write failure
// ---------------------------------------------------------------------------

describe('deleteTransaction — Supabase write failure', () => {
  it('removes the transaction from local state even when the remote delete fails', async () => {
    useStore.getState().addTransaction({
      type: 'expense', amount: 50, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    const id = useStore.getState().transactions[0].id;

    withUser();
    useStore.getState().deleteTransaction(id);
    await flush();

    expect(useStore.getState().transactions).toHaveLength(0);
  });

  it('marks the id as unsynced when the remote delete fails', async () => {
    useStore.getState().addTransaction({
      type: 'expense', amount: 50, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    const id = useStore.getState().transactions[0].id;

    withUser();
    useStore.getState().deleteTransaction(id);
    await flush();

    expect(useStore.getState().unsyncedIds).toContain(id);
  });
});

// ---------------------------------------------------------------------------
// resetMonth — Supabase write failure
// ---------------------------------------------------------------------------

describe('resetMonth — Supabase write failure', () => {
  it('clears the month locally, marks the ids as unsynced and reports the error', async () => {
    useStore.getState().addTransaction({
      type: 'expense', amount: 50, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    const id = useStore.getState().transactions[0].id;

    withUser();
    useStore.getState().resetMonth('2026-10');
    await flush();

    expect(useStore.getState().transactions).toHaveLength(0);
    expect(useStore.getState().unsyncedIds).toContain(id);
    expect(useStore.getState().syncError).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// addCategory — Supabase write failure
// ---------------------------------------------------------------------------

describe('addCategory — Supabase write failure', () => {
  it('keeps the new category in local state after a failed write', async () => {
    withUser();
    const before = useStore.getState().categories.length;
    useStore.getState().addCategory({ name: 'Pets', color: '#ff0000', icon: 'Paw' });
    await flush();

    expect(useStore.getState().categories).toHaveLength(before + 1);
  });

  it('adds the new category id to unsyncedIds on failure', async () => {
    withUser();
    const before = useStore.getState().categories.length;
    useStore.getState().addCategory({ name: 'Pets', color: '#ff0000', icon: 'Paw' });
    await flush();

    const newCat = useStore.getState().categories[before];
    expect(useStore.getState().unsyncedIds).toContain(newCat.id);
  });
});

// ---------------------------------------------------------------------------
// addGoal — Supabase write failure
// ---------------------------------------------------------------------------

describe('addGoal — Supabase write failure', () => {
  it('keeps the goal in local state after a failed write', async () => {
    withUser();
    useStore.getState().addGoal({ name: 'Emergency Fund', targetAmount: 5000 });
    await flush();

    expect(useStore.getState().goals).toHaveLength(1);
    expect(useStore.getState().goals[0].name).toBe('Emergency Fund');
  });

  it('adds the goal id to unsyncedIds on failure', async () => {
    withUser();
    useStore.getState().addGoal({ name: 'Vacation', targetAmount: 2000 });
    await flush();

    const goalId = useStore.getState().goals[0].id;
    expect(useStore.getState().unsyncedIds).toContain(goalId);
  });
});

// ---------------------------------------------------------------------------
// contributeToGoal — Supabase write failure
// ---------------------------------------------------------------------------

describe('contributeToGoal — Supabase write failure', () => {
  it('keeps the contribution and transaction locally after a failed write', async () => {
    // Create the goal without userId first
    useStore.getState().addGoal({ name: 'Car', targetAmount: 10000 });
    const goalId = useStore.getState().goals[0].id;

    withUser();
    useStore.getState().contributeToGoal(goalId, 500, '2026-10-01');
    await flush();

    const { goals, transactions } = useStore.getState();
    expect(goals[0].contributions).toHaveLength(1);
    expect(transactions.some((t) => t.categoryId === 'cat-savings' && t.amount === 500)).toBe(true);
  });

  it('marks the transaction id as unsynced when the contribution write fails', async () => {
    useStore.getState().addGoal({ name: 'Car', targetAmount: 10000 });
    const goalId = useStore.getState().goals[0].id;

    withUser();
    useStore.getState().contributeToGoal(goalId, 500, '2026-10-01');
    await flush();

    const txId = useStore.getState().transactions[0].id;
    expect(useStore.getState().unsyncedIds).toContain(txId);
  });
});

// ---------------------------------------------------------------------------
// dismissSyncError
// ---------------------------------------------------------------------------

describe('dismissSyncError', () => {
  it('clears syncError when called', async () => {
    withUser();
    useStore.getState().addTransaction({
      type: 'expense', amount: 1, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    await flush();
    expect(useStore.getState().syncError).not.toBeNull();

    useStore.getState().dismissSyncError();
    expect(useStore.getState().syncError).toBeNull();
  });

  it('does not clear unsyncedIds when called', async () => {
    withUser();
    useStore.getState().addTransaction({
      type: 'expense', amount: 1, date: '2026-10-01', categoryId: 'cat-food', isRecurring: false,
    });
    await flush();
    const { unsyncedIds } = useStore.getState();
    expect(unsyncedIds.length).toBeGreaterThan(0);

    useStore.getState().dismissSyncError();
    expect(useStore.getState().unsyncedIds.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Local-only mode — Supabase code paths NOT taken when userId is null
// ---------------------------------------------------------------------------

describe('local-only mode (no userId)', () => {
  it('addTransaction works without touching Supabase when userId is null', async () => {
    // userId is null by default after reset()
    useStore.getState().addTransaction({
      type: 'income', amount: 3000, date: '2026-10-01', categoryId: 'cat-income', isRecurring: false,
    });
    await flush();

    // Local state updated, no sync error, no unsynced ids
    expect(useStore.getState().transactions).toHaveLength(1);
    expect(useStore.getState().syncError).toBeNull();
    expect(useStore.getState().unsyncedIds).toHaveLength(0);
  });

  it('addGoal works without touching Supabase when userId is null', async () => {
    useStore.getState().addGoal({ name: 'Test', targetAmount: 1000 });
    await flush();

    expect(useStore.getState().goals).toHaveLength(1);
    expect(useStore.getState().syncError).toBeNull();
    expect(useStore.getState().unsyncedIds).toHaveLength(0);
  });
});
