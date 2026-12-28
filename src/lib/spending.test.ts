import { describe, expect, it } from 'vitest'
import { getPace, getSmallPurchases, isCounted, isFixed, isFlexible, isRecurringPayment } from './spending'
import type { Transaction } from '../types'

let n = 0
const tx = (date: string, amount: number, categoryId = 'cat-groceries', extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${n++}`, date, amount, type: 'expense', categoryId, isRecurring: false, ...extra,
})

describe('what counts', () => {
  it('never counts transfers and savings', () => {
    expect(isCounted(tx('2026-12-01', 5, 'cat-transfer'))).toBe(false)
    expect(isCounted(tx('2026-12-01', 5, 'cat-savings'))).toBe(false)
  })
  it('treats bills and repeating transactions as fixed', () => {
    expect(isFixed(tx('2026-12-01', 5, 'cat-rent'))).toBe(true)
    expect(isFixed(tx('2026-12-01', 5, 'cat-dining', { isRecurring: true }))).toBe(true)
    expect(isFixed(tx('2026-12-01', 5, 'cat-dining', { recurringParentId: 'x' }))).toBe(true)
    expect(isFlexible(tx('2026-12-01', 5, 'cat-dining'))).toBe(true)
    expect(isFlexible(tx('2026-12-01', 5, 'cat-income', { type: 'income' }))).toBe(false)
  })
})

it('recurring payments are fixed costs, without income or money put aside', () => {
  expect(isRecurringPayment(tx('2026-12-01', 5, 'cat-bills'))).toBe(true)
  expect(isRecurringPayment(tx('2026-12-01', 5, 'cat-dining', { isRecurring: true }))).toBe(true)
  expect(isRecurringPayment(tx('2026-12-01', 5, 'cat-dining'))).toBe(false)
  expect(isRecurringPayment(tx('2026-12-01', 5, 'cat-income', { type: 'income', isRecurring: true }))).toBe(false)
  expect(isRecurringPayment(tx('2026-12-01', 5, 'cat-transfer', { isRecurring: true }))).toBe(false)
})

describe('getPace', () => {
  it('compares the same day of the month', () => {
    const p = getPace([tx('2026-11-02', 10), tx('2026-11-20', 100), tx('2026-12-03', 25), tx('2026-12-01', 500, 'cat-rent')], '2026-12', '2026-12-10')
    expect(p).toMatchObject({ asOf: 3, spent: 25, spentBefore: 10, diff: 15, basedOn: ['2026-11'] })
    expect(p.current).toEqual([0, 0, 25])
  })
  it('stops at the last day with data and ignores dates in the future', () => {
    const p = getPace([tx('2026-12-05', 10), tx('2026-12-30', 99)], '2026-12', '2026-12-20')
    expect(p).toMatchObject({ asOf: 5, spent: 10 })
  })
  it('has no comparison without an earlier month', () => {
    const p = getPace([tx('2026-12-05', 10)], '2026-12', '2026-12-20')
    expect(p.before).toBeNull()
    expect(p.basedOn).toEqual([])
  })
  it('compares finished months in full, whatever their length', () => {
    const p = getPace([tx('2026-01-31', 40), tx('2026-02-28', 30)], '2026-02', '2026-12-20')
    expect(p).toMatchObject({ asOf: 28, spent: 30, spentBefore: 40, diff: -10 })
    expect(p.changes[0]).toMatchObject({ amount: 30, before: 40, diff: -10 })
  })
  it('uses the average once three months have data', () => {
    const p = getPace([tx('2026-09-01', 10), tx('2026-10-01', 20), tx('2026-11-01', 60), tx('2026-12-01', 45)], '2026-12', '2026-12-01')
    expect(p.basedOn).toHaveLength(3)
    expect(p).toMatchObject({ spentBefore: 30, diff: 15 })
  })
  it('works across a year boundary and in an empty month', () => {
    expect(getPace([tx('2026-12-01', 5)], '2027-01', '2027-01-04')).toMatchObject({ asOf: 1, spent: 0, spentBefore: 5, basedOn: ['2026-12'] })
  })
  it('ranks the biggest increase first, and the changes add up to the total difference', () => {
    const p = getPace([
      tx('2026-11-01', 50, 'cat-dining'), tx('2026-11-01', 10), tx('2026-11-01', 7, 'cat-health'),
      tx('2026-12-01', 20, 'cat-dining'), tx('2026-12-01', 45.1), tx('2026-12-01', 3.2, 'cat-travel'),
    ], '2026-12', '2026-12-01')
    expect(p.changes.map((c) => c.categoryId)).toEqual(['cat-groceries', 'cat-travel', 'cat-health', 'cat-dining'])
    expect(p.changes.reduce((s, c) => s + c.diff, 0)).toBeCloseTo(p.diff)
  })
})

it('getSmallPurchases groups shops and leaves out cash, friends and fixed costs', () => {
  const r = getSmallPurchases([
    tx('2026-12-01', 3, 'cat-groceries', { description: 'REWE' }), tx('2026-12-02', 12, 'cat-groceries', { description: 'rewe ' }),
    tx('2026-12-02', 4, 'cat-dining', { description: 'Bakery' }), tx('2026-12-02', 5, 'cat-cash', { description: 'ATM' }),
    tx('2026-12-02', 5, 'cat-friends', { description: 'Sam' }), tx('2026-12-02', 9, 'cat-bills', { description: 'Phone' }),
    tx('2026-11-02', 4, 'cat-groceries', { description: 'REWE' }),
  ], '2026-12')
  expect(r).toEqual({ count: 2, total: 7, shops: [{ name: 'REWE', visits: 2, total: 15 }] })
})
