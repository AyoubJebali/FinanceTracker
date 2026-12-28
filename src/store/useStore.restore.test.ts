import { beforeEach, expect, it, vi } from 'vitest'

// Records every write in order and can be told to fail on one table
const calls: { table: string; op: string; ids?: string[] }[] = []
let failOn = ''
vi.mock('../lib/supabase', () => ({
  supabaseConfigured: true,
  supabase: {
    from: (table: string) => {
      const call: (typeof calls)[number] = { table, op: '' }
      const q: Record<string, unknown> = {
        then: (resolve: (v: unknown) => unknown) => {
          calls.push(call)
          return Promise.resolve({ error: failOn === `${call.op} ${table}` ? { message: 'no' } : null }).then(resolve)
        },
        eq: () => q,
        in: (_c: string, ids: string[]) => { call.ids = ids; return q },
      }
      for (const op of ['upsert', 'insert', 'delete', 'update']) q[op] = () => { call.op = op; return q }
      return q
    },
  },
}))

import { useStore } from './useStore'
import { DEFAULT_CATEGORIES } from '../lib/defaultCategories'
import type { Transaction } from '../types'

const tx = (id: string): Transaction => ({ id, date: '2026-12-01', amount: 1, type: 'expense', categoryId: 'cat-other', isRecurring: false })
const custom = { id: 'mine', name: 'Pets', color: '#112233', icon: 'Gift' }
const backup = { transactions: [tx('keep'), tx('new')], categories: DEFAULT_CATEGORIES, budgets: [], goals: [], currency: 'EUR' }
const flush = () => new Promise((r) => setTimeout(r, 10))

beforeEach(() => {
  calls.length = 0
  failOn = ''
  useStore.setState({
    userId: null, transactions: [tx('keep'), tx('old')], categories: [...DEFAULT_CATEGORIES, custom],
    budgets: [{ id: 'b', categoryId: 'cat-rent', monthlyLimit: 5, month: '2026-12' }], goals: [], currency: 'USD', unsyncedIds: [], syncError: null,
  })
})

it('replaces everything locally and writes nothing online when signed out', async () => {
  useStore.getState().restoreBackup(backup)
  await flush()
  expect(useStore.getState()).toMatchObject(backup)
  expect(calls).toEqual([])
})

it('writes the backup to the account first, then removes only what it does not contain', async () => {
  useStore.setState({ userId: 'u' })
  useStore.getState().restoreBackup(backup)
  await flush()
  const deletes = calls.filter((c) => c.op === 'delete')
  expect(deletes).toEqual([
    { table: 'transactions', op: 'delete', ids: ['old'] },
    { table: 'budgets', op: 'delete', ids: ['b'] },
    { table: 'categories', op: 'delete', ids: ['mine'] },
  ])
  expect(calls.findIndex((c) => c.op === 'delete')).toBeGreaterThan(calls.findLastIndex((c) => c.op === 'upsert'))
  expect(useStore.getState().syncError).toBeNull()
})

it('removes nothing from the account if writing the backup fails', async () => {
  failOn = 'upsert transactions'
  useStore.setState({ userId: 'u' })
  useStore.getState().restoreBackup(backup)
  await flush()
  expect(calls.some((c) => c.op === 'delete')).toBe(false)
  expect(useStore.getState().syncError).not.toBeNull()
})
