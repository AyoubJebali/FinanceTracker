import type { Category } from '../types';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-rent',          name: 'Rent',          color: '#6366f1', icon: 'Home' },
  { id: 'cat-groceries',     name: 'Groceries',     color: '#22c55e', icon: 'ShoppingCart' },
  { id: 'cat-transport',     name: 'Transport',     color: '#f59e0b', icon: 'Car' },
  { id: 'cat-utilities',     name: 'Utilities',     color: '#0ea5e9', icon: 'Zap' },
  { id: 'cat-dining',        name: 'Dining',        color: '#f97316', icon: 'UtensilsCrossed' },
  { id: 'cat-entertainment', name: 'Entertainment', color: '#a855f7', icon: 'Tv' },
  { id: 'cat-health',        name: 'Health',        color: '#ec4899', icon: 'Heart' },
  { id: 'cat-income',        name: 'Income',        color: '#14b8a6', icon: 'TrendingUp' },
  { id: 'cat-savings',       name: 'Savings',       color: '#10b981', icon: 'PiggyBank' },
  { id: 'cat-other',         name: 'Other',         color: '#94a3b8', icon: 'MoreHorizontal' },
];
