import { beforeEach, expect, it } from 'vitest'
import { useStore } from './useStore'
import { DEFAULT_CATEGORIES, missingNewCategories } from '../lib/defaultCategories'
import type { Transaction } from '../types'

const tx = (id: string): Transaction => ({ id, date: '2026-12-01', amount: 1, type: 'expense', categoryId: 'cat-other', isRecurring: false })
const old = DEFAULT_CATEGORIES.filter((c) => ['cat-rent', 'cat-income', 'cat-savings', 'cat-other'].includes(c.id))

beforeEach(() => { localStorage.clear(); useStore.setState({ transactions: [], userId: null }) })

it('offers new categories once, and does not bring back deleted ones', () => {
  const added = missingNewCategories(old)
  expect(added.map((c) => c.id)).toContain('cat-transfer')
  expect(missingNewCategories([...old, ...added].filter((c) => c.id !== 'cat-cash'))).toEqual([])
  expect(missingNewCategories(DEFAULT_CATEGORIES)).toEqual([])
})

it('upgrades saved data from version 2 without touching anything else', async () => {
  const custom = { id: 'mine', name: 'Pets', color: '#112233', icon: 'Gift' }
  localStorage.setItem('finance-tracker-data', JSON.stringify({
    version: 2, state: { transactions: [tx('a')], categories: [...old, custom], budgets: [], goals: [{ id: 'g', name: 'Trip', targetAmount: 5, contributions: [] }], currency: 'EUR' },
  }))
  await useStore.persist.rehydrate()
  const s = useStore.getState()
  expect(s.categories.slice(0, 5)).toEqual([...old, custom])
  expect(s.categories).toHaveLength(11)
  expect(s.transactions).toEqual([tx('a')])
  expect(s.goals).toHaveLength(1)
  expect(s.currency).toBe('EUR')
})

it('recategorize changes only the listed transactions', () => {
  useStore.setState({ transactions: [tx('a'), tx('b')] })
  useStore.getState().recategorize([{ id: 'a', categoryId: 'cat-cash' }, { id: 'missing', categoryId: 'cat-cash' }])
  expect(useStore.getState().transactions.map((t) => t.categoryId)).toEqual(['cat-cash', 'cat-other'])
})
