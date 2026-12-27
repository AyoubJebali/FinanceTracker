import { describe, it, expect } from 'vitest'
import { CURRENCIES } from './currencies'

// ---------------------------------------------------------------------------
// CURRENCIES list integrity
// ---------------------------------------------------------------------------

describe('CURRENCIES', () => {
  it('is a non-empty array', () => {
    expect(CURRENCIES.length).toBeGreaterThan(0)
  })

  it('every entry has a non-empty code', () => {
    for (const c of CURRENCIES) {
      expect(c.code.trim()).toBeTruthy()
    }
  })

  it('every entry has a non-empty symbol', () => {
    for (const c of CURRENCIES) {
      expect(c.symbol.trim()).toBeTruthy()
    }
  })

  it('every entry has a non-empty name', () => {
    for (const c of CURRENCIES) {
      expect(c.name.trim()).toBeTruthy()
    }
  })

  it('all codes are unique', () => {
    const codes = CURRENCIES.map((c) => c.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('includes USD as the first currency (used as fallback)', () => {
    expect(CURRENCIES[0].code).toBe('USD')
  })

  it('USD has the $ symbol', () => {
    const usd = CURRENCIES.find((c) => c.code === 'USD')!
    expect(usd.symbol).toBe('$')
  })

  it('EUR has the € symbol', () => {
    const eur = CURRENCIES.find((c) => c.code === 'EUR')!
    expect(eur.symbol).toBe('€')
  })

  it('GBP has the £ symbol', () => {
    const gbp = CURRENCIES.find((c) => c.code === 'GBP')!
    expect(gbp.symbol).toBe('£')
  })

  it('JPY has the ¥ symbol', () => {
    const jpy = CURRENCIES.find((c) => c.code === 'JPY')!
    expect(jpy.symbol).toBe('¥')
  })
})

// ---------------------------------------------------------------------------
// Formatting helpers (mirrors the logic in useCurrency)
// The hook delegates all math to these two pure expressions — test them here
// without needing a React context.
// ---------------------------------------------------------------------------

const format    = (symbol: string, amount: number) => `${symbol}${amount.toFixed(2)}`
const formatInt = (symbol: string, amount: number) => `${symbol}${Math.round(amount)}`

describe('format (symbol + toFixed(2))', () => {
  it('formats a whole number with two decimal places', () => {
    expect(format('$', 100)).toBe('$100.00')
  })

  it('formats a fractional amount correctly', () => {
    expect(format('$', 9.5)).toBe('$9.50')
  })

  it('always produces exactly 2 decimal places', () => {
    // toFixed(2) must pad trailing zero — test both cases
    expect(format('$', 1.1)).toBe('$1.10')
    expect(format('$', 1.23)).toBe('$1.23')
  })

  it('works with a multi-character symbol', () => {
    expect(format('CHF', 200)).toBe('CHF200.00')
  })

  it('formats zero', () => {
    expect(format('€', 0)).toBe('€0.00')
  })

  it('formats negative amounts', () => {
    expect(format('$', -49.99)).toBe('$-49.99')
  })
})

describe('formatInt (symbol + Math.round)', () => {
  it('rounds a float to the nearest integer', () => {
    expect(formatInt('$', 99.6)).toBe('$100')
  })

  it('truncates the decimal part when below .5', () => {
    expect(formatInt('$', 99.4)).toBe('$99')
  })

  it('formats zero', () => {
    expect(formatInt('¥', 0)).toBe('¥0')
  })

  it('works with a multi-character symbol', () => {
    expect(formatInt('MAD', 1500.9)).toBe('MAD1501')
  })
})
