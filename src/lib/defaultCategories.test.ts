import { describe, it, expect } from 'vitest'
import { DEFAULT_CATEGORIES } from './defaultCategories'

describe('DEFAULT_CATEGORIES', () => {
  it('is a non-empty array', () => {
    expect(DEFAULT_CATEGORIES.length).toBeGreaterThan(0)
  })

  it('every category has a non-empty id', () => {
    for (const c of DEFAULT_CATEGORIES) {
      expect(c.id.trim()).toBeTruthy()
    }
  })

  it('all ids are unique', () => {
    const ids = DEFAULT_CATEGORIES.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('every category has a non-empty name', () => {
    for (const c of DEFAULT_CATEGORIES) {
      expect(c.name.trim()).toBeTruthy()
    }
  })

  it('every category has a valid hex color', () => {
    for (const c of DEFAULT_CATEGORIES) {
      expect(c.color).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  })

  it('every category has a non-empty icon string', () => {
    for (const c of DEFAULT_CATEGORIES) {
      expect(c.icon.trim()).toBeTruthy()
    }
  })

  it('includes the special cat-savings category (required for goal contributions)', () => {
    const savings = DEFAULT_CATEGORIES.find((c) => c.id === 'cat-savings')
    expect(savings).toBeDefined()
  })

  it('includes the special cat-income category', () => {
    const income = DEFAULT_CATEGORIES.find((c) => c.id === 'cat-income')
    expect(income).toBeDefined()
  })

  it('cat-savings category is named "Savings"', () => {
    const savings = DEFAULT_CATEGORIES.find((c) => c.id === 'cat-savings')!
    expect(savings.name).toBe('Savings')
  })

  it('cat-income category is named "Income"', () => {
    const income = DEFAULT_CATEGORIES.find((c) => c.id === 'cat-income')!
    expect(income.name).toBe('Income')
  })
})
