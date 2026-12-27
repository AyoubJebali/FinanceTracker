import { describe, expect, it, vi } from 'vitest'
import { buildInsightPrompt, streamInsights, DEMO_KEY, DEMO_CHUNKS } from './aiInsights'
import type { Transaction, Category, SavingsGoal } from '../types'

const CATEGORIES: Category[] = [
  { id: 'cat-food', name: 'Food', color: '#f00', icon: 'utensils' },
  { id: 'cat-income', name: 'Income', color: '#0f0', icon: 'wallet' },
]

const TRANSACTIONS: Transaction[] = [
  { id: 't1', type: 'expense', amount: 200, date: '2026-04-10', categoryId: 'cat-food', isRecurring: false },
  { id: 't2', type: 'income',  amount: 1500, date: '2026-04-01', categoryId: 'cat-income', isRecurring: false },
]

const GOALS: SavingsGoal[] = [
  { id: 'g1', name: 'Emergency Fund', targetAmount: 5000, contributions: [{ date: '2026-04-01', amount: 500, transactionId: 't1' }] },
]

// ---------------------------------------------------------------------------
// buildInsightPrompt
// ---------------------------------------------------------------------------
describe('buildInsightPrompt', () => {
  it('returns system and user strings', () => {
    const { system, user } = buildInsightPrompt(TRANSACTIONS, CATEGORIES, GOALS, 'EUR')
    expect(typeof system).toBe('string')
    expect(typeof user).toBe('string')
    expect(system.length).toBeGreaterThan(0)
    expect(user.length).toBeGreaterThan(0)
  })

  it('includes the currency code in the user prompt', () => {
    const { user } = buildInsightPrompt(TRANSACTIONS, CATEGORIES, GOALS, 'EUR')
    expect(user).toContain('EUR')
  })

  it('includes monthlyTotals, topCategoriesByMonth, and activeGoals keys', () => {
    const { user } = buildInsightPrompt(TRANSACTIONS, CATEGORIES, GOALS, 'USD')
    const parsed = JSON.parse(user.replace(/^Here is my financial data.*\n\n/, ''))
    expect(parsed).toHaveProperty('monthlyTotals')
    expect(parsed).toHaveProperty('topCategoriesByMonth')
    expect(parsed).toHaveProperty('activeGoals')
  })

  it('excludes completed goals from activeGoals', () => {
    const completed: SavingsGoal[] = [
      { ...GOALS[0], completedAt: '2026-04-01T00:00:00.000Z' },
    ]
    const { user } = buildInsightPrompt(TRANSACTIONS, CATEGORIES, completed, 'USD')
    const parsed = JSON.parse(user.replace(/^Here is my financial data.*\n\n/, ''))
    expect(parsed.activeGoals).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// streamInsights — demo mode
// ---------------------------------------------------------------------------
describe('streamInsights — demo mode', () => {
  it('calls onChunk for each DEMO_CHUNKS entry and then onDone', async () => {
    const chunks: string[] = []
    const onChunk = vi.fn((text: string) => chunks.push(text))
    const onDone = vi.fn()
    const onError = vi.fn()

    await streamInsights(DEMO_KEY, 'sys', 'usr', onChunk, onDone, onError)

    expect(onError).not.toHaveBeenCalled()
    expect(onChunk).toHaveBeenCalledTimes(DEMO_CHUNKS.length)
    expect(chunks).toEqual(DEMO_CHUNKS)
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('never calls fetch when using the demo key', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    await streamInsights(DEMO_KEY, 'sys', 'usr', vi.fn(), vi.fn(), vi.fn())
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})
