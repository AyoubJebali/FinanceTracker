import type { Transaction } from '../types';
import { TRANSFER_ID } from './defaultCategories';

/** Money moved between your own accounts or put aside. Neither income nor spending. */
export const NOT_COUNTED_IDS = new Set([TRANSFER_ID, 'cat-savings']);
/** Costs that are the same every month, so they can't show overspending. */
export const FIXED_IDS = new Set(['cat-rent', 'cat-utilities', 'cat-bills']);

/** Purchases below this are "small". */
export const SMALL_PURCHASE = 10;
/** Money that left the account without buying something from a shop. */
const NOT_A_SHOP_IDS = new Set(['cat-cash', 'cat-friends']);

export const isCounted = (tx: Transaction) => !NOT_COUNTED_IDS.has(tx.categoryId);
export const isFixed = (tx: Transaction) =>
  FIXED_IDS.has(tx.categoryId) || tx.isRecurring || !!tx.recurringParentId;
/** Bills you pay regularly: the same transactions that make up "Fixed costs" on Home. */
export const isRecurringPayment = (tx: Transaction) => tx.type === 'expense' && isCounted(tx) && isFixed(tx);
export const isFlexible = (tx: Transaction) => tx.type === 'expense' && isCounted(tx) && !isFixed(tx);

const cents = (n: number) => Math.round(n * 100) / 100;
export const sumAmounts = (txs: Transaction[]) => cents(txs.reduce((s, t) => s + t.amount, 0));

const dayOf = (tx: Transaction) => Number(tx.date.slice(8, 10));
const inMonth = (txs: Transaction[], month: string) => txs.filter((t) => t.date.startsWith(`${month}-`));

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function previousMonths(month: string, n: number): string[] {
  const [y, m] = month.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(y, m - 2 - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

/** Running total for each day; index 0 is day 1. */
function runningTotal(txs: Transaction[], days: number): number[] {
  const perDay = Array<number>(days).fill(0);
  for (const t of txs) {
    const d = dayOf(t);
    if (d >= 1 && d <= days) perDay[d - 1] += t.amount;
  }
  let total = 0;
  return perDay.map((v) => (total = cents(total + v)));
}

export interface CategoryChange {
  categoryId: string;
  amount: number;
  before: number;
  diff: number;
}

export interface Pace {
  days: number;
  /** Last day covered by the comparison. */
  asOf: number;
  current: number[];
  /** Null when there is no earlier month to compare with. */
  before: number[] | null;
  /** Months behind `before`: the last one, or the last three averaged once all three have data. */
  basedOn: string[];
  spent: number;
  spentBefore: number;
  diff: number;
  changes: CategoryChange[];
}

/**
 * Compares flexible spending in `month` with earlier months at the same day of the month.
 * For the running month it stops at the latest day that has any transaction, because days that
 * haven't been entered yet would otherwise look like days without spending.
 */
export function getPace(transactions: Transaction[], month: string, today: string): Pace {
  const days = daysInMonth(month);
  const all = inMonth(transactions, month);
  const isRunning = month === today.slice(0, 7);
  const todayDay = Number(today.slice(8, 10));
  const asOf = isRunning
    ? Math.max(1, ...all.map(dayOf).filter((d) => d <= todayDay))
    : days;

  const flexible = all.filter(isFlexible);
  const current = runningTotal(flexible, days).slice(0, asOf);

  const earlier = previousMonths(month, 3).map((m) => ({ m, txs: inMonth(transactions, m).filter(isFlexible) }));
  const used = earlier.every((e) => e.txs.length > 0) ? earlier : earlier.slice(0, 1).filter((e) => e.txs.length > 0);

  let before: number[] | null = null;
  if (used.length > 0) {
    // A finished month is compared with complete months, whatever their length
    const totals = used.map((e) => {
      const length = daysInMonth(e.m);
      const t = runningTotal(e.txs, length);
      return Array.from({ length: days }, (_, i) => (i === days - 1 ? t[length - 1] : t[Math.min(i, length - 1)]));
    });
    before = Array.from({ length: days }, (_, i) => cents(totals.reduce((s, t) => s + t[i], 0) / used.length));
  }

  const upTo = asOf === days ? 31 : asOf;
  const map = new Map<string, { amount: number; before: number }>();
  const add = (t: Transaction, key: 'amount' | 'before', value: number) => {
    const row = map.get(t.categoryId) ?? { amount: 0, before: 0 };
    row[key] += value;
    map.set(t.categoryId, row);
  };
  flexible.filter((t) => dayOf(t) <= upTo).forEach((t) => add(t, 'amount', t.amount));
  used.forEach((e) => e.txs.filter((t) => dayOf(t) <= upTo).forEach((t) => add(t, 'before', t.amount / used.length)));

  const spent = current[asOf - 1] ?? 0;
  const spentBefore = before?.[asOf - 1] ?? 0;
  return {
    days, asOf, current, before, spent, spentBefore,
    basedOn: used.map((e) => e.m),
    diff: cents(spent - spentBefore),
    changes: [...map]
      .map(([categoryId, v]) => ({
        categoryId, amount: cents(v.amount), before: cents(v.before), diff: cents(v.amount - v.before),
      }))
      .sort((a, b) => b.diff - a.diff || b.amount - a.amount),
  };
}

export interface Shop {
  name: string;
  visits: number;
  total: number;
}

/** Shops visited more than once in a month, and what the small purchases add up to. */
export function getSmallPurchases(transactions: Transaction[], month: string) {
  const purchases = inMonth(transactions, month).filter((t) => isFlexible(t) && !NOT_A_SHOP_IDS.has(t.categoryId));
  const small = purchases.filter((t) => t.amount < SMALL_PURCHASE);

  const shops = new Map<string, Shop>();
  for (const t of purchases) {
    const name = t.description?.trim();
    if (!name) continue;
    const shop = shops.get(name.toLowerCase()) ?? { name, visits: 0, total: 0 };
    shop.visits += 1;
    shop.total = cents(shop.total + t.amount);
    shops.set(name.toLowerCase(), shop);
  }
  return {
    count: small.length,
    total: sumAmounts(small),
    shops: [...shops.values()].filter((s) => s.visits > 1).sort((a, b) => b.total - a.total),
  };
}
