import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from './useStore'
import type { Transaction } from '../types'

const tx = (id: string, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id, date, amount: 10, type: 'expense', categoryId: 'cat-other', isRecurring: false, ...extra,
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 15, 12))
  useStore.setState({ transactions: [], userId: null })
})
afterEach(() => vi.useRealTimers())

describe('repeating transactions', () => {
  const seeded = (seed: Transaction) => {
    useStore.setState({ transactions: [seed] })
    useStore.getState().seedRecurringTransactions()
    return useStore.getState().transactions.filter((t) => t.recurringParentId).map((t) => t.date)
  }

  it('adds this month once, clamped to the length of the month', () => {
    expect(seeded(tx('a', '2026-10-31', { isRecurring: true, recurringDayOfMonth: 31 }))).toEqual(['2026-12-31'])
    useStore.getState().seedRecurringTransactions()
    expect(useStore.getState().transactions).toHaveLength(2)
  })

  it('adds nothing before the first date', () => {
    expect(seeded(tx('a', '2027-02-01', { isRecurring: true }))).toEqual([])
  })

  it('adds nothing after the end date, even within its month', () => {
    expect(seeded(tx('a', '2026-10-20', { isRecurring: true, recurringEndDate: '2026-12-05' }))).toEqual([])
    expect(seeded(tx('a', '2026-10-20', { isRecurring: true, recurringEndDate: '2026-12-20' }))).toEqual(['2026-12-20'])
  })
})

describe('importTransactions', () => {
  it('skips known ids and ids repeated in the file, and returns the number added', () => {
    useStore.setState({ transactions: [tx('a', '2026-12-01')] })
    const file = [tx('a', '2026-12-01'), tx('b', '2026-12-02'), tx('b', '2026-12-02')]
    expect(useStore.getState().importTransactions(file)).toBe(1)
    expect(useStore.getState().importTransactions(file)).toBe(0)
    expect(useStore.getState().transactions).toHaveLength(2)
  })
})
