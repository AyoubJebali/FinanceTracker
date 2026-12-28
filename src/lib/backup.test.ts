import { describe, expect, it } from 'vitest'
import { createBackup, isBackup, parseBackup, type BackupData } from './backup'
import { DEFAULT_CATEGORIES } from './defaultCategories'

const data: BackupData = {
  currency: 'EUR',
  categories: DEFAULT_CATEGORIES,
  transactions: [
    { id: 'a', date: '2026-12-01', amount: 5, type: 'expense', categoryId: 'cat-rent', isRecurring: true, recurringDayOfMonth: 1, description: 'Rent' },
    { id: 'b', date: '2026-12-02', amount: 0.07, type: 'income', categoryId: 'cat-income', isRecurring: false },
  ],
  budgets: [{ id: 'x', categoryId: 'cat-dining', monthlyLimit: 20.5, month: '2026-12' }],
  goals: [{ id: 'g', name: 'Trip', targetAmount: 100, targetDate: '2027-06-01', contributions: [{ date: '2026-12-01', amount: 5, transactionId: 'a' }] }],
}
const raw = () => JSON.parse(createBackup(data)) as Record<string, unknown>

describe('backup', () => {
  it('comes back exactly as it was saved', () => expect(parseBackup(raw())).toEqual(data))

  it('is told apart from a list of transactions', () => {
    expect(isBackup(raw())).toBe(true)
    expect(isBackup([])).toBe(false)
    expect(isBackup(null)).toBe(false)
  })

  it.each<[string, Record<string, unknown>]>([
    ['newer version', { version: 2 }],
    ['missing list', { budgets: undefined }],
    ['bad transaction', { transactions: [{ ...data.transactions[0], amount: -1 }] }],
    ['repeated id', { transactions: [data.transactions[0], data.transactions[0]] }],
    ['bad limit', { budgets: [{ ...data.budgets[0], monthlyLimit: 0 }] }],
    ['bad month', { budgets: [{ ...data.budgets[0], month: '2026-13' }] }],
    ['unsafe color', { categories: [{ ...DEFAULT_CATEGORIES[0], color: 'url(x)' }] }],
    ['bad contribution', { goals: [{ ...data.goals[0], contributions: [null] }] }],
    ['unknown currency', { currency: 'XXX' }],
  ])('rejects: %s', (_name, change) => expect(() => parseBackup({ ...raw(), ...change })).toThrow())
})
