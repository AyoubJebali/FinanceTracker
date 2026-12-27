import { describe, it, expect } from 'vitest';
import {
  getMonthlyTotals,
  getCategoryMonthlyTotals,
  getLastNMonths,
  formatMonthLabel,
  getSavingsCapacity,
  getDiscretionarySpend,
  getDailyExpenseTotals,
  getDailySpendFence,
} from './aggregations';
import type { Transaction, Category } from '../types';

function tx(
  overrides: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'date' | 'categoryId'>
): Transaction {
  return { id: `id-${Math.random()}`, isRecurring: false, ...overrides };
}

// ---------------------------------------------------------------------------
// getMonthlyTotals
// ---------------------------------------------------------------------------
describe('getMonthlyTotals', () => {
  it('returns empty array for no transactions', () => {
    expect(getMonthlyTotals([])).toEqual([]);
  });

  it('groups transactions by YYYY-MM', () => {
    const transactions = [
      tx({ type: 'income', amount: 1000, date: '2026-01-15', categoryId: 'cat-income' }),
      tx({ type: 'expense', amount: 300, date: '2026-01-20', categoryId: 'cat-food' }),
      tx({ type: 'income', amount: 500, date: '2026-02-10', categoryId: 'cat-income' }),
    ];
    const result = getMonthlyTotals(transactions);
    expect(result).toHaveLength(2);
    expect(result[0].month).toBe('2026-01');
    expect(result[0].income).toBe(1000);
    expect(result[0].expenses).toBe(300);
    expect(result[1].month).toBe('2026-02');
    expect(result[1].income).toBe(500);
    expect(result[1].expenses).toBe(0);
  });

  it('calculates savings rate correctly', () => {
    const transactions = [
      tx({ type: 'income', amount: 1000, date: '2026-01-01', categoryId: 'cat-income' }),
      tx({ type: 'expense', amount: 800, date: '2026-01-02', categoryId: 'cat-food' }),
    ];
    const [jan] = getMonthlyTotals(transactions);
    expect(jan.savingsRate).toBe(20); // (1000-800)/1000*100 = 20
  });

  it('sets savingsRate to 0 when there is no income', () => {
    const transactions = [
      tx({ type: 'expense', amount: 200, date: '2026-03-01', categoryId: 'cat-food' }),
    ];
    const [mar] = getMonthlyTotals(transactions);
    expect(mar.savingsRate).toBe(0);
  });

  it('sorts results chronologically ascending', () => {
    const transactions = [
      tx({ type: 'income', amount: 100, date: '2026-03-01', categoryId: 'cat-income' }),
      tx({ type: 'income', amount: 100, date: '2026-01-01', categoryId: 'cat-income' }),
      tx({ type: 'income', amount: 100, date: '2026-02-01', categoryId: 'cat-income' }),
    ];
    const result = getMonthlyTotals(transactions);
    expect(result.map((r) => r.month)).toEqual(['2026-01', '2026-02', '2026-03']);
  });

  it('handles months with only income (savingsRate = 100)', () => {
    const transactions = [
      tx({ type: 'income', amount: 500, date: '2026-04-01', categoryId: 'cat-income' }),
    ];
    const [apr] = getMonthlyTotals(transactions);
    expect(apr.income).toBe(500);
    expect(apr.expenses).toBe(0);
    expect(apr.savingsRate).toBe(100);
  });

  it('handles months with only expenses (savingsRate = 0)', () => {
    const transactions = [
      tx({ type: 'expense', amount: 300, date: '2026-05-01', categoryId: 'cat-food' }),
    ];
    const [may] = getMonthlyTotals(transactions);
    expect(may.income).toBe(0);
    expect(may.expenses).toBe(300);
    expect(may.savingsRate).toBe(0);
  });

  it('accumulates multiple transactions of the same type in the same month', () => {
    const transactions = [
      tx({ type: 'expense', amount: 100, date: '2026-06-01', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 50, date: '2026-06-15', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 25, date: '2026-06-28', categoryId: 'cat-food' }),
    ];
    const [jun] = getMonthlyTotals(transactions);
    expect(jun.expenses).toBe(175);
  });

  it('produces a negative savingsRate when expenses exceed income', () => {
    const transactions = [
      tx({ type: 'income', amount: 200, date: '2026-07-01', categoryId: 'cat-income' }),
      tx({ type: 'expense', amount: 400, date: '2026-07-02', categoryId: 'cat-food' }),
    ];
    const [jul] = getMonthlyTotals(transactions);
    expect(jul.savingsRate).toBeLessThan(0);
  });
});

// ---------------------------------------------------------------------------
// getCategoryMonthlyTotals
// ---------------------------------------------------------------------------
describe('getCategoryMonthlyTotals', () => {
  it('returns empty array when no transactions match the category', () => {
    const transactions = [
      tx({ type: 'expense', amount: 100, date: '2026-01-01', categoryId: 'cat-food' }),
    ];
    expect(getCategoryMonthlyTotals(transactions, 'cat-rent')).toEqual([]);
  });

  it('filters by categoryId and sums by month', () => {
    const transactions = [
      tx({ type: 'expense', amount: 100, date: '2026-01-01', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 200, date: '2026-01-15', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 500, date: '2026-01-05', categoryId: 'cat-rent' }),
    ];
    const result = getCategoryMonthlyTotals(transactions, 'cat-food');
    expect(result).toHaveLength(1);
    expect(result[0].month).toBe('2026-01');
    expect(result[0].amount).toBe(300);
  });

  it('sorts results chronologically', () => {
    const transactions = [
      tx({ type: 'expense', amount: 100, date: '2026-03-01', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 100, date: '2026-01-01', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 100, date: '2026-02-01', categoryId: 'cat-food' }),
    ];
    const result = getCategoryMonthlyTotals(transactions, 'cat-food');
    expect(result.map((r) => r.month)).toEqual(['2026-01', '2026-02', '2026-03']);
  });

  it('returns empty array for empty transaction list', () => {
    expect(getCategoryMonthlyTotals([], 'cat-food')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getLastNMonths
// ---------------------------------------------------------------------------
describe('getLastNMonths', () => {
  it('returns exactly n months', () => {
    expect(getLastNMonths(3)).toHaveLength(3);
    expect(getLastNMonths(6)).toHaveLength(6);
    expect(getLastNMonths(12)).toHaveLength(12);
  });

  it('last entry is the current month', () => {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const months = getLastNMonths(3);
    expect(months[months.length - 1]).toBe(currentMonth);
  });

  it('months are in ascending chronological order', () => {
    const months = getLastNMonths(6);
    for (let i = 1; i < months.length; i++) {
      expect(months[i - 1] < months[i]).toBe(true);
    }
  });

  it('correctly wraps across year boundaries', () => {
    const months = getLastNMonths(12);
    const allValid = months.every((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m));
    expect(allValid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// formatMonthLabel
// ---------------------------------------------------------------------------
describe('formatMonthLabel', () => {
  it('formats January correctly', () => {
    expect(formatMonthLabel('2026-01')).toBe("Jan '26");
  });

  it('formats December correctly', () => {
    expect(formatMonthLabel('2026-12')).toBe("Dec '26");
  });

  it('uses 2-digit year', () => {
    expect(formatMonthLabel('2025-06')).toBe("Jun '25");
  });

  it('formats all 12 months without error', () => {
    const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    for (let m = 1; m <= 12; m++) {
      const key = `2026-${String(m).padStart(2, '0')}`;
      const label = formatMonthLabel(key);
      expect(label).toContain(MONTH_NAMES[m - 1]);
      expect(label).toContain("'26");
    }
  });
});

// ---------------------------------------------------------------------------
// getSavingsCapacity
// ---------------------------------------------------------------------------

function monthTxs(month: string, income: number, expense: number): Transaction[] {
  return [
    tx({ type: 'income',  amount: income,  date: `${month}-01`, categoryId: 'cat-income' }),
    tx({ type: 'expense', amount: expense, date: `${month}-05`, categoryId: 'cat-food' }),
  ];
}

describe('getSavingsCapacity', () => {
  it('returns zero average and empty months when no transactions', () => {
    const result = getSavingsCapacity([], 3);
    expect(result.average).toBe(0);
    expect(result.months).toHaveLength(3);
    expect(result.months.every((m) => m.surplus === 0)).toBe(true);
  });

  it('calculates average surplus correctly across n months', () => {
    // 3 months with surplus 1000 each → average = 1000
    const now = new Date();
    const months: Transaction[] = [];
    for (let i = 2; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push(...monthTxs(m, 3000, 2000));
    }
    const result = getSavingsCapacity(months, 3);
    expect(result.average).toBeCloseTo(1000, 1);
  });

  it('returns null trendPct when prior period has no data', () => {
    const now = new Date();
    const m = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const result = getSavingsCapacity(monthTxs(m, 2000, 1000), 3);
    expect(result.trendPct).toBeNull();
  });

  it('returns positive trendPct when current surplus improved vs prior', () => {
    // Prior 3 months: surplus 100/mo; Current 3 months: surplus 1000/mo
    const txs: Transaction[] = [];
    const now = new Date();
    for (let i = 5; i >= 3; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      txs.push(...monthTxs(m, 2000, 1900)); // surplus 100
    }
    for (let i = 2; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      txs.push(...monthTxs(m, 3000, 2000)); // surplus 1000
    }
    const result = getSavingsCapacity(txs, 3);
    expect(result.trendPct).not.toBeNull();
    expect(result.trendPct!).toBeGreaterThan(0);
  });

  it('months array length equals n', () => {
    expect(getSavingsCapacity([], 1).months).toHaveLength(1);
    expect(getSavingsCapacity([], 6).months).toHaveLength(6);
  });

  it('surplus can be negative when expenses exceed income', () => {
    const now = new Date();
    const m = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const result = getSavingsCapacity(monthTxs(m, 500, 1000), 1);
    expect(result.average).toBeLessThan(0);
  });
});

// ---------------------------------------------------------------------------
// getDiscretionarySpend
// ---------------------------------------------------------------------------

const CATS_DISC: Category[] = [
  { id: 'cat-food',  name: 'Food',  color: '#f00', icon: 'x' },
  { id: 'cat-rent',  name: 'Rent',  color: '#00f', icon: 'x' },
  { id: 'cat-other', name: 'Other', color: '#0f0', icon: 'x' },
];

describe('getDiscretionarySpend', () => {
  it('returns empty array when no expense transactions', () => {
    const incomeOnly = [tx({ type: 'income', amount: 1000, date: '2026-06-01', categoryId: 'cat-income' })];
    expect(getDiscretionarySpend(incomeOnly, CATS_DISC, 3)).toEqual([]);
  });

  it('returns empty array for empty transactions', () => {
    expect(getDiscretionarySpend([], CATS_DISC, 3)).toEqual([]);
  });

  it('only includes expenses within the last n months', () => {
    // Very old expense should be excluded; current month expense should be included
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const txs = [
      tx({ type: 'expense', amount: 500, date: `${currentMonth}-10`, categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 999, date: '2020-01-01', categoryId: 'cat-rent' }),
    ];
    const result = getDiscretionarySpend(txs, CATS_DISC, 3);
    expect(result.some((r) => r.categoryId === 'cat-rent')).toBe(false);
    expect(result.some((r) => r.categoryId === 'cat-food')).toBe(true);
  });

  it('sums amounts across the n months per category', () => {
    const now = new Date();
    const txs: Transaction[] = [];
    for (let i = 2; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      txs.push(tx({ type: 'expense', amount: 100, date: `${m}-05`, categoryId: 'cat-food' }));
    }
    const result = getDiscretionarySpend(txs, CATS_DISC, 3);
    const food = result.find((r) => r.categoryId === 'cat-food');
    expect(food?.totalAmount).toBe(300);
    expect(food?.monthlyAvg).toBeCloseTo(100, 1);
  });

  it('sorts by totalAmount descending', () => {
    const now = new Date();
    const m = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const txs = [
      tx({ type: 'expense', amount: 50,  date: `${m}-01`, categoryId: 'cat-other' }),
      tx({ type: 'expense', amount: 200, date: `${m}-02`, categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 100, date: `${m}-03`, categoryId: 'cat-rent' }),
    ];
    const result = getDiscretionarySpend(txs, CATS_DISC, 3);
    expect(result[0].totalAmount).toBeGreaterThanOrEqual(result[1].totalAmount);
    expect(result[1].totalAmount).toBeGreaterThanOrEqual(result[2].totalAmount);
  });

  it('uses "Unknown" for categories not in the categories array', () => {
    const now = new Date();
    const m = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const txs = [tx({ type: 'expense', amount: 100, date: `${m}-01`, categoryId: 'cat-mystery' })];
    const result = getDiscretionarySpend(txs, CATS_DISC, 3);
    expect(result[0].categoryName).toBe('Unknown');
  });

  it('ignores income transactions', () => {
    const now = new Date();
    const m = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const txs = [
      tx({ type: 'income', amount: 5000, date: `${m}-01`, categoryId: 'cat-income' }),
    ];
    expect(getDiscretionarySpend(txs, CATS_DISC, 3)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// getDailyExpenseTotals
// ---------------------------------------------------------------------------
describe('getDailyExpenseTotals', () => {
  it('sums expenses per day and ignores income', () => {
    const transactions = [
      tx({ type: 'expense', amount: 10.5, date: '2026-07-01', categoryId: 'cat-food' }),
      tx({ type: 'expense', amount: 4.25, date: '2026-07-01', categoryId: 'cat-transport' }),
      tx({ type: 'income', amount: 2000, date: '2026-07-01', categoryId: 'cat-income' }),
      tx({ type: 'expense', amount: 30, date: '2026-07-03', categoryId: 'cat-food' }),
    ];
    const result = getDailyExpenseTotals(transactions);
    expect(result['2026-07-01']).toBe(14.75);
    expect(result['2026-07-03']).toBe(30);
    expect(Object.keys(result)).toHaveLength(2);
  });

  it('returns empty object for no transactions', () => {
    expect(getDailyExpenseTotals([])).toEqual({});
  });
});

// ---------------------------------------------------------------------------
// getDailySpendFence
// ---------------------------------------------------------------------------
describe('getDailySpendFence', () => {
  it('returns null with fewer than 5 spending days', () => {
    expect(getDailySpendFence([10, 20, 30, 0, 0])).toBeNull();
  });

  it('computes median + 3·1.4826·MAD over non-zero totals', () => {
    // non-zero: [10, 20, 30, 40, 50] → median 30, MAD 10
    const fence = getDailySpendFence([0, 10, 20, 30, 40, 50, 0]);
    expect(fence).toBeCloseTo(30 + 3 * 1.4826 * 10, 4);
  });

  it('falls back to 2× median when MAD is 0', () => {
    expect(getDailySpendFence([25, 25, 25, 25, 25])).toBe(50);
  });
});
