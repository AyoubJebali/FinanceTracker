import { describe, expect, it } from 'vitest'
import { parseTransactionImport } from './transactionImport'

const row = { id: 'a', date: '2026-12-01', amount: 5, type: 'expense', categoryId: 'cat-other', isRecurring: false }

describe('parseTransactionImport', () => {
  it('accepts a valid row and drops unknown keys', () => {
    const [tx] = parseTransactionImport([{ ...row, extra: 'x' }])
    expect(tx).toMatchObject(row)
    expect(tx).not.toHaveProperty('extra')
  })

  it.each([
    ['not an array', {}], ['null row', [null]], ['zero amount', [{ ...row, amount: 0 }]],
    ['text amount', [{ ...row, amount: '5' }]], ['impossible date', [{ ...row, date: '2026-02-30' }]],
    ['unknown type', [{ ...row, type: 'transfer' }]], ['missing id', [{ ...row, id: '' }]],
    ['too many rows', Array(10_001).fill(row)],
  ])('rejects %s', (_name, input) => expect(() => parseTransactionImport(input)).toThrow())
})
