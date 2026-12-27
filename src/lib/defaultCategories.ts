import type { Category } from '../types';

export const TRANSFER_ID = 'cat-transfer';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-rent',          name: 'Rent',          color: '#6366f1', icon: 'Home' },
  { id: 'cat-groceries',     name: 'Groceries',     color: '#22c55e', icon: 'ShoppingCart' },
  { id: 'cat-dining',        name: 'Dining',        color: '#f97316', icon: 'UtensilsCrossed' },
  { id: 'cat-shopping',      name: 'Shopping',      color: '#3b82f6', icon: 'ShoppingBag' },
  { id: 'cat-transport',     name: 'Transport',     color: '#f59e0b', icon: 'Car' },
  { id: 'cat-utilities',     name: 'Utilities',     color: '#0ea5e9', icon: 'Zap' },
  { id: 'cat-bills',         name: 'Bills',         color: '#8b5cf6', icon: 'CreditCard' },
  { id: 'cat-entertainment', name: 'Entertainment', color: '#a855f7', icon: 'Tv' },
  { id: 'cat-health',        name: 'Health',        color: '#ec4899', icon: 'Heart' },
  { id: 'cat-travel',        name: 'Travel',        color: '#84cc16', icon: 'Plane' },
  { id: 'cat-friends',       name: 'Friends',       color: '#f43f5e', icon: 'Users' },
  { id: 'cat-cash',          name: 'Cash',          color: '#78716c', icon: 'Banknote' },
  { id: 'cat-income',        name: 'Income',        color: '#14b8a6', icon: 'TrendingUp' },
  { id: 'cat-savings',       name: 'Savings',       color: '#10b981', icon: 'PiggyBank' },
  { id: TRANSFER_ID,         name: 'Transfers',     color: '#64748b', icon: 'ArrowLeftRight' },
  { id: 'cat-other',         name: 'Other',         color: '#94a3b8', icon: 'MoreHorizontal' },
];

const ADDED_LATER = new Set(['cat-shopping', 'cat-bills', 'cat-travel', 'cat-friends', 'cat-cash', TRANSFER_ID]);

/**
 * Categories introduced after the first release that this user doesn't have yet.
 * Transfers can't be deleted, so once it exists the others were already offered and are not re-added.
 */
export function missingNewCategories(categories: Category[]): Category[] {
  const ids = new Set(categories.map((c) => c.id));
  if (ids.has(TRANSFER_ID)) return [];
  return DEFAULT_CATEGORIES.filter((c) => ADDED_LATER.has(c.id) && !ids.has(c.id));
}
