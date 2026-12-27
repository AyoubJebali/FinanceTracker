import type { Transaction, Category } from '../types';

export interface MonthlyTotal {
  month: string; // 'YYYY-MM'
  income: number;
  expenses: number;
  savingsRate: number;
}

export interface CategoryMonthlyTotal {
  month: string;
  amount: number;
}

export function getMonthlyTotals(transactions: Transaction[]): MonthlyTotal[] {
  const map: Record<string, { income: number; expenses: number }> = {};
  for (const t of transactions) {
    const key = t.date.slice(0, 7);
    if (!map[key]) map[key] = { income: 0, expenses: 0 };
    if (t.type === 'income') map[key].income += t.amount;
    else map[key].expenses += t.amount;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { income, expenses }]) => ({
      month,
      income,
      expenses,
      savingsRate: income > 0 ? Math.round(((income - expenses) / income) * 100) : 0,
    }));
}

export function getCategoryMonthlyTotals(
  transactions: Transaction[],
  categoryId: string
): CategoryMonthlyTotal[] {
  const map: Record<string, number> = {};
  for (const t of transactions) {
    if (t.categoryId !== categoryId) continue;
    const key = t.date.slice(0, 7);
    map[key] = (map[key] ?? 0) + t.amount;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amount]) => ({ month, amount }));
}

export function getLastNMonths(n: number): string[] {
  const now = new Date();
  const months: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

export function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${MONTH_NAMES[m - 1]} '${String(year).slice(2)}`;
}

export function getDailyExpenseTotals(transactions: Transaction[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const key = t.date.slice(0, 10);
    map[key] = Math.round(((map[key] ?? 0) + t.amount) * 100) / 100;
  }
  return map;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

// Upper fence for "unusually high" daily spend: median + 3·1.4826·MAD over the
// non-zero daily totals. Needs ≥ 5 spending days; when MAD is 0 (identical
// amounts) falls back to 2× median. Returns null when there is too little data.
export function getDailySpendFence(dailyTotals: number[]): number | null {
  const nonZero = dailyTotals.filter((v) => v > 0);
  if (nonZero.length < 5) return null;
  const med = median(nonZero);
  const mad = median(nonZero.map((v) => Math.abs(v - med)));
  if (mad === 0) return med * 2;
  return med + 3 * 1.4826 * mad;
}

export interface SavingsCapacity {
  average: number;
  trendPct: number | null;
  months: { month: string; surplus: number }[];
}

export function getSavingsCapacity(transactions: Transaction[], n = 3): SavingsCapacity {
  const months = getLastNMonths(n);
  const allMonthly = getMonthlyTotals(transactions);

  const monthData = months.map((month) => {
    const found = allMonthly.find((d) => d.month === month);
    const surplus = Math.round(((found?.income ?? 0) - (found?.expenses ?? 0)) * 100) / 100;
    return { month, surplus };
  });

  const average = Math.round(
    (monthData.reduce((s, m) => s + m.surplus, 0) / (monthData.length || 1)) * 100
  ) / 100;

  // Compare against the prior period of the same length
  const priorMonths = getLastNMonths(n * 2).slice(0, n);
  const priorSurpluses = priorMonths.map((month) => {
    const found = allMonthly.find((d) => d.month === month);
    return (found?.income ?? 0) - (found?.expenses ?? 0);
  });
  const priorAvg = priorSurpluses.reduce((s, x) => s + x, 0) / (priorSurpluses.length || 1);
  const trendPct =
    priorAvg !== 0 ? Math.round(((average - priorAvg) / Math.abs(priorAvg)) * 100) : null;

  return { average, trendPct, months: monthData };
}

export interface CategorySpend {
  categoryId: string;
  categoryName: string;
  totalAmount: number;
  monthlyAvg: number;
}

export function getDiscretionarySpend(
  transactions: Transaction[],
  categories: Category[],
  n = 3,
): CategorySpend[] {
  const months = getLastNMonths(n);
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const relevant = transactions.filter(
    (t) => t.type === 'expense' && months.some((m) => t.date.startsWith(m)),
  );

  const totals: Record<string, number> = {};
  for (const t of relevant) {
    totals[t.categoryId] = (totals[t.categoryId] ?? 0) + t.amount;
  }

  return Object.entries(totals)
    .map(([categoryId, totalAmount]) => ({
      categoryId,
      categoryName: catMap[categoryId] ?? 'Unknown',
      totalAmount: Math.round(totalAmount * 100) / 100,
      monthlyAvg: Math.round((totalAmount / n) * 100) / 100,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);
}
