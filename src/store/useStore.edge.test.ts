/**
 * Edge-case tests for useStore.
 * These complement the basic CRUD tests in useStore.test.ts without duplicating them.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from './useStore'
import { DEFAULT_CATEGORIES } from '../lib/defaultCategories'

const reset = () => {
  localStorage.clear()
  useStore.setState({
    transactions: [],
    categories: DEFAULT_CATEGORIES,
    budgets: [],
    goals: [],
    currency: 'USD',
  })
}

beforeEach(reset)

// ---------------------------------------------------------------------------
// seedRecurringTransactions — day-clamping edge cases
// ---------------------------------------------------------------------------

describe('seedRecurringTransactions — day clamping', () => {
  it('clamps day 31 to the last day of a 30-day month (e.g. April)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-15T12:00:00Z')) // April has 30 days

    useStore.setState({
      transactions: [
        {
          id: 'seed-31',
          type: 'expense',
          amount: 200,
          date: '2026-01-31',
          categoryId: 'cat-utilities',
          description: 'Monthly bill',
          isRecurring: true,
          recurringDayOfMonth: 31,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const child = useStore
      .getState()
      .transactions.find((t) => t.recurringParentId === 'seed-31')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2026-04-30') // clamped from 31 → 30

    vi.useRealTimers()
  })

  it('clamps day 30 to 28 for a non-leap February', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-02-10T12:00:00Z')) // 2025 is not a leap year

    useStore.setState({
      transactions: [
        {
          id: 'seed-30',
          type: 'expense',
          amount: 500,
          date: '2025-01-30',
          categoryId: 'cat-rent',
          description: 'Rent',
          isRecurring: true,
          recurringDayOfMonth: 30,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const child = useStore
      .getState()
      .transactions.find((t) => t.recurringParentId === 'seed-30')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2025-02-28') // clamped from 30 → 28

    vi.useRealTimers()
  })

  it('clamps day 29 to 29 for a leap-year February (2024)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-02-10T12:00:00Z')) // 2024 is a leap year

    useStore.setState({
      transactions: [
        {
          id: 'seed-leap',
          type: 'expense',
          amount: 300,
          date: '2024-01-29',
          categoryId: 'cat-utilities',
          description: 'Subscription',
          isRecurring: true,
          recurringDayOfMonth: 29,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const child = useStore
      .getState()
      .transactions.find((t) => t.recurringParentId === 'seed-leap')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2024-02-29') // leap day exists

    vi.useRealTimers()
  })

  it('uses recurringDayOfMonth override instead of the seed date day', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-override',
          type: 'expense',
          amount: 99,
          date: '2026-04-05', // seed created on the 5th...
          categoryId: 'cat-utilities',
          description: 'Streaming',
          isRecurring: true,
          recurringDayOfMonth: 15, // ...but should recur on the 15th
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const child = useStore
      .getState()
      .transactions.find((t) => t.recurringParentId === 'seed-override')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2026-05-15')

    vi.useRealTimers()
  })

  it('falls back to the seed date day when recurringDayOfMonth is absent', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-noday',
          type: 'expense',
          amount: 80,
          date: '2026-04-20',
          categoryId: 'cat-utilities',
          description: 'Gym',
          isRecurring: true,
          // no recurringDayOfMonth
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const child = useStore
      .getState()
      .transactions.find((t) => t.recurringParentId === 'seed-noday')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2026-06-20')

    vi.useRealTimers()
  })

  it('generates children for multiple independent seeds in a single call', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-a',
          type: 'expense',
          amount: 100,
          date: '2026-04-01',
          categoryId: 'cat-rent',
          description: 'Rent',
          isRecurring: true,
          recurringDayOfMonth: 1,
        },
        {
          id: 'seed-b',
          type: 'expense',
          amount: 50,
          date: '2026-04-10',
          categoryId: 'cat-utilities',
          description: 'Internet',
          isRecurring: true,
          recurringDayOfMonth: 10,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    const childA = transactions.find((t) => t.recurringParentId === 'seed-a')
    const childB = transactions.find((t) => t.recurringParentId === 'seed-b')

    expect(childA).toBeDefined()
    expect(childB).toBeDefined()

    vi.useRealTimers()
  })

  it('child transaction inherits type and categoryId from the seed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-income',
          type: 'income',
          amount: 3000,
          date: '2026-04-01',
          categoryId: 'cat-income',
          description: 'Salary',
          isRecurring: true,
          recurringDayOfMonth: 1,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const child = useStore
      .getState()
      .transactions.find((t) => t.recurringParentId === 'seed-income')!

    expect(child.type).toBe('income')
    expect(child.categoryId).toBe('cat-income')
    expect(child.isRecurring).toBe(false)

    vi.useRealTimers()
  })

  it('does not treat a recurring child as a seed (children are skipped)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'expense',
          amount: 100,
          date: '2026-04-01',
          categoryId: 'cat-rent',
          isRecurring: true,
          recurringDayOfMonth: 1,
        },
        // An existing child from May
        {
          id: 'child-may',
          type: 'expense',
          amount: 100,
          date: '2026-05-01',
          categoryId: 'cat-rent',
          isRecurring: false,
          recurringParentId: 'seed-1',
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    // Only one new child should be created (for June); child-may must not spawn its own child
    const children = transactions.filter((t) => t.recurringParentId === 'seed-1')
    expect(children).toHaveLength(2) // may + june

    const juneChild = children.find((t) => t.date.startsWith('2026-06'))
    expect(juneChild).toBeDefined()

    vi.useRealTimers()
  })
})

// ---------------------------------------------------------------------------
// contributeToGoal — unknown goalId
// ---------------------------------------------------------------------------

describe('contributeToGoal — unknown goalId', () => {
  it('still creates the savings transaction even when goalId is unknown', () => {
    useStore.getState().contributeToGoal('nonexistent-goal', 100, '2026-05-01')

    const { transactions } = useStore.getState()
    expect(transactions).toHaveLength(1)
    expect(transactions[0].categoryId).toBe('cat-savings')
    expect(transactions[0].amount).toBe(100)
  })

  it('uses a generic description when goalId is unknown', () => {
    useStore.getState().contributeToGoal('nonexistent-goal', 100, '2026-05-01')

    const desc = useStore.getState().transactions[0].description
    expect(desc).toBe('Savings contribution')
  })

  it('does not add a contribution entry to any goal when goalId is unknown', () => {
    useStore.getState().addGoal({ name: 'Car', targetAmount: 10000 })
    useStore.getState().contributeToGoal('nonexistent-goal', 100, '2026-05-01')

    const goal = useStore.getState().goals[0]
    expect(goal.contributions).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// Category CRUD
// ---------------------------------------------------------------------------

describe('addCategory', () => {
  it('appends a new category with a generated id', () => {
    const before = useStore.getState().categories.length
    useStore.getState().addCategory({ name: 'Pets', color: '#ff0000', icon: 'Paw' })

    const { categories } = useStore.getState()
    expect(categories).toHaveLength(before + 1)

    const added = categories.find((c) => c.name === 'Pets')!
    expect(added).toBeDefined()
    expect(added.id).toBeTruthy()
    expect(added.color).toBe('#ff0000')
  })
})

describe('updateCategory', () => {
  it('updates name and color of an existing category', () => {
    const id = useStore.getState().categories[0].id

    useStore.getState().updateCategory(id, { name: 'Housing', color: '#123456' })

    const updated = useStore.getState().categories.find((c) => c.id === id)!
    expect(updated.name).toBe('Housing')
    expect(updated.color).toBe('#123456')
  })

  it('does not mutate other categories', () => {
    const cats = useStore.getState().categories
    const firstId = cats[0].id
    const secondId = cats[1].id
    const secondNameBefore = cats[1].name

    useStore.getState().updateCategory(firstId, { name: 'Updated' })

    const secondAfter = useStore.getState().categories.find((c) => c.id === secondId)!
    expect(secondAfter.name).toBe(secondNameBefore)
  })

  it('does nothing visible when id is not found', () => {
    const before = useStore.getState().categories.map((c) => c.name)

    useStore.getState().updateCategory('no-such-id', { name: 'Ghost' })

    const after = useStore.getState().categories.map((c) => c.name)
    expect(after).toEqual(before)
  })
})

describe('deleteCategory', () => {
  it('removes the category by id', () => {
    const id = useStore.getState().categories[0].id
    const before = useStore.getState().categories.length

    useStore.getState().deleteCategory(id)

    expect(useStore.getState().categories).toHaveLength(before - 1)
    expect(useStore.getState().categories.find((c) => c.id === id)).toBeUndefined()
  })

  it('leaves unrelated categories intact', () => {
    const cats = useStore.getState().categories
    const idToDelete = cats[0].id
    const secondId = cats[1].id

    useStore.getState().deleteCategory(idToDelete)

    expect(useStore.getState().categories.find((c) => c.id === secondId)).toBeDefined()
  })

  it('transactions referencing a deleted category are NOT auto-deleted (orphaned FK)', () => {
    // The store does NOT cascade-delete transactions when a category is removed.
    // This test documents that intentional behavior.
    useStore.getState().addTransaction({
      type: 'expense',
      amount: 50,
      date: '2026-05-01',
      categoryId: 'cat-rent',
      isRecurring: false,
    })

    useStore.getState().deleteCategory('cat-rent')

    const { transactions } = useStore.getState()
    expect(transactions).toHaveLength(1)
    expect(transactions[0].categoryId).toBe('cat-rent') // still there, just orphaned
  })
})

// ---------------------------------------------------------------------------
// completeGoal edge cases
// ---------------------------------------------------------------------------

describe('completeGoal', () => {
  it('does not throw and state stays consistent when goalId is unknown', () => {
    useStore.getState().addGoal({ name: 'Holiday', targetAmount: 2000 })

    expect(() => useStore.getState().completeGoal('no-such-id')).not.toThrow()

    // The real goal must remain unchanged
    expect(useStore.getState().goals[0].completedAt).toBeUndefined()
  })

  it('completedAt is a valid ISO date string', () => {
    useStore.getState().addGoal({ name: 'Laptop', targetAmount: 1200 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().completeGoal(goalId)

    const { completedAt } = useStore.getState().goals[0]
    expect(completedAt).toBeTruthy()
    expect(new Date(completedAt!).toString()).not.toBe('Invalid Date')
  })
})

// ---------------------------------------------------------------------------
// deleteGoal edge cases
// ---------------------------------------------------------------------------

describe('deleteGoal', () => {
  it('does nothing when goalId is not found', () => {
    useStore.getState().addGoal({ name: 'Trip', targetAmount: 500 })

    useStore.getState().deleteGoal('no-such-id', { cancelTransactions: false })

    expect(useStore.getState().goals).toHaveLength(1)
  })
})

// ---------------------------------------------------------------------------
// contributeToGoal — multiple contributions accumulate
// ---------------------------------------------------------------------------

describe('contributeToGoal — cumulative contributions', () => {
  it('accumulates multiple contributions on the same goal', () => {
    useStore.getState().addGoal({ name: 'Emergency Fund', targetAmount: 5000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().contributeToGoal(goalId, 200, '2026-05-01')
    useStore.getState().contributeToGoal(goalId, 300, '2026-05-15')
    useStore.getState().contributeToGoal(goalId, 100, '2026-05-20')

    const goal = useStore.getState().goals[0]
    expect(goal.contributions).toHaveLength(3)

    const total = goal.contributions.reduce((sum, c) => sum + c.amount, 0)
    expect(total).toBe(600)
  })

  it('each contribution creates a separate savings transaction', () => {
    useStore.getState().addGoal({ name: 'Emergency Fund', targetAmount: 5000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().contributeToGoal(goalId, 200, '2026-05-01')
    useStore.getState().contributeToGoal(goalId, 300, '2026-05-15')

    const { transactions } = useStore.getState()
    const savingsTx = transactions.filter((t) => t.categoryId === 'cat-savings')
    expect(savingsTx).toHaveLength(2)
  })
})

// ---------------------------------------------------------------------------
// importTransactions — mixed batch (some new, some duplicate)
// ---------------------------------------------------------------------------

describe('importTransactions — mixed batch', () => {
  it('only imports non-duplicate transactions from a mixed batch', () => {
    const existing = {
      id: 'tx-existing',
      type: 'expense' as const,
      amount: 50,
      date: '2026-04-01',
      categoryId: 'cat-other',
      isRecurring: false,
    }
    useStore.getState().importTransactions([existing])

    const incoming = [
      existing, // duplicate
      { id: 'tx-new', type: 'expense' as const, amount: 75, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false },
    ]
    useStore.getState().importTransactions(incoming)

    const { transactions } = useStore.getState()
    expect(transactions).toHaveLength(2)
    expect(transactions.some((t) => t.id === 'tx-new')).toBe(true)
  })
})
