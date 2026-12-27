import { expect, it } from 'vitest'
import { monthLabel, shiftMonth } from './useMonth'

it('moves across year boundaries', () => {
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  expect(monthLabel('2026-12')).toBe('December 2026')
})
