import { describe, expect, it } from 'vitest'
import { parseAmount } from './parseAmount'

describe('parseAmount', () => {
  it.each([
    ['12', 12], ['3.50', 3.5], ['3,50', 3.5], ['3,5', 3.5], [',99', 0.99], ['.5', 0.5], ['0,07', 0.07],
    ['1,234.56', 1234.56], ['1.234,56', 1234.56], ['1.234', 1234], ['1 234,56', 1234.56],
    ["1'234.50", 1234.5], ['1.234.567,89', 1234567.89], ['1086.22', 1086.22], [' 5 ', 5],
  ])('reads %s', (input, expected) => expect(parseAmount(input)).toBe(expected))

  it.each(['', ' ', '0', '0,00', '-5', 'abc', '12abc', '1.2.3', '1,23,4', '0.125', '1.234.56', '.', ',', '1e5', 'Infinity', '12,3456'])(
    'rejects "%s"', (input) => expect(parseAmount(input)).toBeNull())
})
