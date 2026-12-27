import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from './useStore'
import { DEFAULT_CATEGORIES } from '../lib/defaultCategories'

const SAVINGS_CAT_ID = 'cat-savings'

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
// Transactions
// ---------------------------------------------------------------------------
describe('addTransaction', () => {
  it('prepends a transaction with a generated id', () => {
    const s = useStore.getState()
    s.addTransaction({ type: 'expense', amount: 50, date: '2026-05-01', categoryId: 'cat-groceries', isRecurring: false })
    const { transactions } = useStore.getState()
    expect(transactions).toHaveLength(1)
    expect(transactions[0].id).toBeTruthy()
    expect(transactions[0].amount).toBe(50)
  })

  it('prepends — newest transaction comes first', () => {
    const s = useStore.getState()
    s.addTransaction({ type: 'expense', amount: 10, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false })
    s.addTransaction({ type: 'expense', amount: 20, date: '2026-05-02', categoryId: 'cat-other', isRecurring: false })
    const { transactions } = useStore.getState()
    expect(transactions[0].amount).toBe(20)
    expect(transactions[1].amount).toBe(10)
  })
})

describe('resetMonth', () => {
  const tx = (id: string, date: string, extra = {}) => ({
    id, date, amount: 10, type: 'expense' as const, categoryId: 'cat-other', isRecurring: false, ...extra,
  })

  it('deletes only the transactions of the given month', () => {
    useStore.setState({ transactions: [
      tx('nov', '2026-11-30'), tx('first', '2026-12-01'), tx('last', '2026-12-31'),
      tx('jan', '2027-01-01'), tx('last-year', '2025-12-15'),
    ] })
    useStore.getState().resetMonth('2026-12')
    expect(useStore.getState().transactions.map((t) => t.id)).toEqual(['nov', 'jan', 'last-year'])
  })

  it('keeps the recurring original from an earlier month', () => {
    useStore.setState({ transactions: [
      tx('copy', '2026-12-02', { recurringParentId: 'rent' }), tx('rent', '2026-11-02', { isRecurring: true }),
    ] })
    useStore.getState().resetMonth('2026-12')
    expect(useStore.getState().transactions.map((t) => t.id)).toEqual(['rent'])
  })

  it('removes only the goal contributions linked to deleted transactions', () => {
    useStore.getState().addGoal({ name: 'Trip', targetAmount: 500 })
    const goalId = useStore.getState().goals[0].id
    useStore.getState().contributeToGoal(goalId, 50, '2026-11-10')
    useStore.getState().contributeToGoal(goalId, 70, '2026-12-10')
    useStore.getState().resetMonth('2026-12')
    expect(useStore.getState().goals[0].contributions.map((c) => c.amount)).toEqual([50])
  })
})

describe('updateTransaction', () => {
  it('updates only the matching transaction', () => {
    useStore.getState().addTransaction({ type: 'expense', amount: 100, date: '2026-05-01', categoryId: 'cat-rent', isRecurring: false })
    const id = useStore.getState().transactions[0].id

    useStore.getState().updateTransaction(id, { amount: 200 })

    const tx = useStore.getState().transactions[0]
    expect(tx.amount).toBe(200)
    expect(tx.categoryId).toBe('cat-rent')
  })

  it('does nothing when id is not found', () => {
    useStore.getState().addTransaction({ type: 'expense', amount: 50, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false })
    useStore.getState().updateTransaction('nonexistent', { amount: 999 })
    expect(useStore.getState().transactions[0].amount).toBe(50)
  })
})

describe('deleteTransaction', () => {
  it('removes the transaction by id', () => {
    const s = useStore.getState()
    s.addTransaction({ type: 'expense', amount: 50, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false })
    const id = useStore.getState().transactions[0].id

    useStore.getState().deleteTransaction(id)

    expect(useStore.getState().transactions).toHaveLength(0)
  })

  it('leaves other transactions untouched', () => {
    const s = useStore.getState()
    s.addTransaction({ type: 'expense', amount: 10, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false })
    s.addTransaction({ type: 'expense', amount: 20, date: '2026-05-02', categoryId: 'cat-other', isRecurring: false })
    const idToDelete = useStore.getState().transactions[1].id

    useStore.getState().deleteTransaction(idToDelete)

    const { transactions } = useStore.getState()
    expect(transactions).toHaveLength(1)
    expect(transactions[0].amount).toBe(20)
  })
})

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------
describe('upsertBudget', () => {
  it('creates a new budget when none exists for that category + month', () => {
    useStore.getState().upsertBudget({ categoryId: 'cat-rent', month: '2026-05', monthlyLimit: 1500 })
    const { budgets } = useStore.getState()
    expect(budgets).toHaveLength(1)
    expect(budgets[0].monthlyLimit).toBe(1500)
    expect(budgets[0].id).toBeTruthy()
  })

  it('updates monthlyLimit when a budget for the same category + month already exists', () => {
    const s = useStore.getState()
    s.upsertBudget({ categoryId: 'cat-rent', month: '2026-05', monthlyLimit: 1500 })
    s.upsertBudget({ categoryId: 'cat-rent', month: '2026-05', monthlyLimit: 1800 })
    const { budgets } = useStore.getState()
    expect(budgets).toHaveLength(1)
    expect(budgets[0].monthlyLimit).toBe(1800)
  })

  it('creates separate budgets for different months', () => {
    const s = useStore.getState()
    s.upsertBudget({ categoryId: 'cat-rent', month: '2026-05', monthlyLimit: 1500 })
    s.upsertBudget({ categoryId: 'cat-rent', month: '2026-06', monthlyLimit: 1600 })
    expect(useStore.getState().budgets).toHaveLength(2)
  })
})

describe('deleteBudget', () => {
  it('removes a budget by id', () => {
    useStore.getState().upsertBudget({ categoryId: 'cat-rent', month: '2026-05', monthlyLimit: 1500 })
    const id = useStore.getState().budgets[0].id

    useStore.getState().deleteBudget(id)

    expect(useStore.getState().budgets).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------
describe('addGoal', () => {
  it('adds a goal with an empty contributions array and generated id', () => {
    useStore.getState().addGoal({ name: 'Vacation', targetAmount: 3000 })
    const { goals } = useStore.getState()
    expect(goals).toHaveLength(1)
    expect(goals[0].id).toBeTruthy()
    expect(goals[0].contributions).toEqual([])
    expect(goals[0].name).toBe('Vacation')
  })
})

describe('contributeToGoal', () => {
  it('appends a contribution to the goal', () => {
    useStore.getState().addGoal({ name: 'Car', targetAmount: 10000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().contributeToGoal(goalId, 500, '2026-05-15')

    const goal = useStore.getState().goals[0]
    expect(goal.contributions).toHaveLength(1)
    expect(goal.contributions[0]).toMatchObject({ date: '2026-05-15', amount: 500 })
  })

  it('creates an expense transaction in the savings category', () => {
    useStore.getState().addGoal({ name: 'Car', targetAmount: 10000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().contributeToGoal(goalId, 500, '2026-05-15')

    const { transactions } = useStore.getState()
    expect(transactions).toHaveLength(1)
    expect(transactions[0].categoryId).toBe(SAVINGS_CAT_ID)
    expect(transactions[0].type).toBe('expense')
    expect(transactions[0].amount).toBe(500)
  })

  it('includes the goal name in the transaction description', () => {
    useStore.getState().addGoal({ name: 'Emergency Fund', targetAmount: 5000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().contributeToGoal(goalId, 200, '2026-05-15')

    const desc = useStore.getState().transactions[0].description
    expect(desc).toContain('Emergency Fund')
  })
})

describe('completeGoal', () => {
  it('sets completedAt on the goal', () => {
    useStore.getState().addGoal({ name: 'Laptop', targetAmount: 2000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().completeGoal(goalId)

    expect(useStore.getState().goals[0].completedAt).toBeTruthy()
  })
})

describe('deleteGoal', () => {
  it('removes the goal by id', () => {
    useStore.getState().addGoal({ name: 'Trip', targetAmount: 1500 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().deleteGoal(goalId, { cancelTransactions: false })

    expect(useStore.getState().goals).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// importTransactions
// ---------------------------------------------------------------------------
describe('importTransactions', () => {
  it('adds transactions that do not already exist', () => {
    const incoming = [
      { id: 'tx-1', type: 'expense' as const, amount: 100, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false },
    ]
    useStore.getState().importTransactions(incoming)
    expect(useStore.getState().transactions).toHaveLength(1)
  })

  it('skips transactions whose id already exists', () => {
    const tx = { id: 'tx-1', type: 'expense' as const, amount: 100, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false }
    useStore.getState().importTransactions([tx])
    useStore.getState().importTransactions([tx])
    expect(useStore.getState().transactions).toHaveLength(1)
  })

  it('does not mutate state when all incoming are duplicates', () => {
    const tx = { id: 'tx-1', type: 'expense' as const, amount: 100, date: '2026-05-01', categoryId: 'cat-other', isRecurring: false }
    useStore.getState().importTransactions([tx])
    const before = useStore.getState().transactions
    useStore.getState().importTransactions([tx])
    expect(useStore.getState().transactions).toBe(before)
  })
})

// ---------------------------------------------------------------------------
// setCurrency
// ---------------------------------------------------------------------------
describe('setCurrency', () => {
  it('updates the currency code', () => {
    useStore.getState().setCurrency('EUR')
    expect(useStore.getState().currency).toBe('EUR')
  })
})

// ---------------------------------------------------------------------------
// seedRecurringTransactions
// ---------------------------------------------------------------------------
describe('seedRecurringTransactions', () => {
  it('generates a child transaction for the current month from a seed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'expense',
          amount: 1200,
          date: '2026-04-01',
          categoryId: 'cat-rent',
          description: 'Rent',
          isRecurring: true,
          recurringDayOfMonth: 1,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    const child = transactions.find((t) => t.recurringParentId === 'seed-1')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2026-05-01')
    expect(child!.amount).toBe(1200)
    expect(child!.isRecurring).toBe(false)

    vi.useRealTimers()
  })

  it('does not generate a duplicate child if one already exists for this month', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'expense',
          amount: 1200,
          date: '2026-04-01',
          categoryId: 'cat-rent',
          description: 'Rent',
          isRecurring: true,
          recurringDayOfMonth: 1,
        },
        {
          id: 'child-1',
          type: 'expense',
          amount: 1200,
          date: '2026-05-01',
          categoryId: 'cat-rent',
          description: 'Rent',
          isRecurring: false,
          recurringParentId: 'seed-1',
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    const children = transactions.filter((t) => t.recurringParentId === 'seed-1')
    expect(children).toHaveLength(1)

    vi.useRealTimers()
  })

  it('skips seed when its date is already the current month', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'expense',
          amount: 500,
          date: '2026-05-05',
          categoryId: 'cat-utilities',
          description: 'Internet',
          isRecurring: true,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    expect(transactions.filter((t) => t.recurringParentId === 'seed-1')).toHaveLength(0)

    vi.useRealTimers()
  })

  it('skips seed when current month is past the recurringEndDate', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-15T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'expense',
          amount: 1200,
          date: '2026-04-01',
          categoryId: 'cat-rent',
          isRecurring: true,
          recurringDayOfMonth: 1,
          recurringEndDate: '2026-12-31',
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    expect(transactions.filter((t) => t.recurringParentId === 'seed-1')).toHaveLength(0)

    vi.useRealTimers()
  })

  it('still seeds on the end month itself', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'expense',
          amount: 1200,
          date: '2026-04-01',
          categoryId: 'cat-rent',
          isRecurring: true,
          recurringDayOfMonth: 1,
          recurringEndDate: '2026-12-31',
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    const child = transactions.find((t) => t.recurringParentId === 'seed-1')
    expect(child).toBeDefined()
    expect(child!.date).toBe('2026-12-01')

    vi.useRealTimers()
  })

  it('seeds normally when no recurringEndDate is set', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2030-06-01T12:00:00Z'))

    useStore.setState({
      transactions: [
        {
          id: 'seed-1',
          type: 'income',
          amount: 3000,
          date: '2026-01-01',
          categoryId: 'cat-income',
          isRecurring: true,
          recurringDayOfMonth: 1,
        },
      ],
    })

    useStore.getState().seedRecurringTransactions()

    const { transactions } = useStore.getState()
    expect(transactions.find((t) => t.recurringParentId === 'seed-1')).toBeDefined()

    vi.useRealTimers()
  })
})

// ---------------------------------------------------------------------------
// contributeToGoal — transactionId linkage
// ---------------------------------------------------------------------------
describe('contributeToGoal — transactionId linkage', () => {
  it('stores transactionId in the contribution matching the created transaction', () => {
    useStore.getState().addGoal({ name: 'Fund', targetAmount: 1000 })
    const goalId = useStore.getState().goals[0].id

    useStore.getState().contributeToGoal(goalId, 300, '2026-06-01')

    const { goals, transactions } = useStore.getState()
    const contribution = goals[0].contributions[0]
    expect(contribution.transactionId).toBeTruthy()
    expect(contribution.transactionId).toBe(transactions[0].id)
  })
})

// ---------------------------------------------------------------------------
// deleteTransaction — goal contribution cleanup
// ---------------------------------------------------------------------------
describe('deleteTransaction — goal contribution cleanup', () => {
  it('removes the linked contribution from the goal when the savings transaction is deleted', () => {
    useStore.getState().addGoal({ name: 'Emergency', targetAmount: 2000 })
    const goalId = useStore.getState().goals[0].id
    useStore.getState().contributeToGoal(goalId, 400, '2026-06-01')

    const txId = useStore.getState().transactions[0].id
    useStore.getState().deleteTransaction(txId)

    expect(useStore.getState().goals[0].contributions).toHaveLength(0)
    expect(useStore.getState().transactions).toHaveLength(0)
  })

  it('cascade-deletes recurring children when the seed is deleted', () => {
    useStore.setState({
      transactions: [
        { id: 'seed-1', type: 'expense', amount: 100, date: '2026-04-01', categoryId: 'cat-food', isRecurring: true },
        { id: 'child-1', type: 'expense', amount: 100, date: '2026-05-01', categoryId: 'cat-food', isRecurring: false, recurringParentId: 'seed-1' },
        { id: 'child-2', type: 'expense', amount: 100, date: '2026-06-01', categoryId: 'cat-food', isRecurring: false, recurringParentId: 'seed-1' },
        { id: 'unrelated', type: 'expense', amount: 50, date: '2026-06-01', categoryId: 'cat-food', isRecurring: false },
      ],
    })

    useStore.getState().deleteTransaction('seed-1')

    const { transactions } = useStore.getState()
    expect(transactions.map((t) => t.id)).toEqual(['unrelated'])
  })
})

// ---------------------------------------------------------------------------
// deleteGoal — cancelTransactions and moveToGoalId
// ---------------------------------------------------------------------------
describe('deleteGoal — cancelTransactions: true', () => {
  it('removes all linked savings transactions from the store', () => {
    useStore.getState().addGoal({ name: 'Vacation', targetAmount: 3000 })
    const goalId = useStore.getState().goals[0].id
    useStore.getState().contributeToGoal(goalId, 100, '2026-06-01')
    useStore.getState().contributeToGoal(goalId, 200, '2026-06-02')

    useStore.getState().deleteGoal(goalId, { cancelTransactions: true })

    expect(useStore.getState().goals).toHaveLength(0)
    expect(useStore.getState().transactions).toHaveLength(0)
  })
})

describe('deleteGoal — moveToGoalId', () => {
  it('appends contributions to the target goal and keeps transactions', () => {
    useStore.getState().addGoal({ name: 'Source', targetAmount: 1000 })
    useStore.getState().addGoal({ name: 'Target', targetAmount: 2000 })
    const [sourceId, targetId] = useStore.getState().goals.map((g) => g.id)

    useStore.getState().contributeToGoal(sourceId, 150, '2026-06-01')
    useStore.getState().contributeToGoal(sourceId, 250, '2026-06-02')

    useStore.getState().deleteGoal(sourceId, { cancelTransactions: false, moveToGoalId: targetId })

    const { goals, transactions } = useStore.getState()
    expect(goals).toHaveLength(1)
    expect(goals[0].id).toBe(targetId)
    expect(goals[0].contributions).toHaveLength(2)
    expect(goals[0].contributions.reduce((s, c) => s + c.amount, 0)).toBe(400)
    expect(transactions).toHaveLength(2)
  })
})
