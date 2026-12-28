import type { AppData, Budget, Category, SavingsGoal } from '../types';
import { CURRENCIES } from './currencies';
import { isRealDate, parseTransactionImport } from './transactionImport';

const APP = 'finance-tracker';
const VERSION = 1;
const MAX_ITEMS = 10_000;

export type BackupData = AppData & { currency: string };

export function createBackup(data: BackupData): string {
  const { transactions, categories, budgets, goals, currency } = data;
  return JSON.stringify(
    { app: APP, version: VERSION, exportedAt: new Date().toISOString(), currency, categories, transactions, budgets, goals },
    null, 2,
  );
}

/** Tells a full backup apart from a plain list of transactions. */
export function isBackup(raw: unknown): raw is Record<string, unknown> {
  return !!raw && typeof raw === 'object' && !Array.isArray(raw) && (raw as { app?: unknown }).app === APP;
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Rebuilds a backup from explicit, checked fields. Throws a user-facing Error if anything is invalid. */
export function parseBackup(raw: unknown): BackupData {
  if (!isBackup(raw)) throw new Error("This isn't a FinanceTracker backup.");
  if (raw.version !== VERSION) throw new Error('This backup was made by a different version of the app.');

  function list<T>(key: string, label: string, read: (row: Record<string, unknown>) => T | null): T[] {
    const rows = (raw as Record<string, unknown>)[key];
    if (!Array.isArray(rows) || rows.length > MAX_ITEMS) throw new Error(`The backup has no valid list of ${label}.`);
    return rows.map((row: unknown, i) => {
      const item = row && typeof row === 'object' ? read(row as Record<string, unknown>) : null;
      if (item === null) throw new Error(`The backup contains invalid ${label} (row ${i + 1}).`);
      return item;
    });
  }
  const text = (v: unknown, max = 100): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
  const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const missing = (v: unknown) => v === undefined || v === null;

  const categories = list<Category>('categories', 'categories', (r) =>
    text(r.id) && text(r.name) && text(r.color) && COLOR_RE.test(r.color) && text(r.icon)
      ? { id: r.id, name: r.name, color: r.color, icon: r.icon }
      : null);

  const budgets = list<Budget>('budgets', 'budgets', (r) =>
    text(r.id) && text(r.categoryId) && positive(r.monthlyLimit) && text(r.month) && MONTH_RE.test(r.month)
      ? { id: r.id, categoryId: r.categoryId, monthlyLimit: r.monthlyLimit, month: r.month }
      : null);

  const goals = list<SavingsGoal>('goals', 'goals', (r) => {
    if (!text(r.id) || !text(r.name) || !positive(r.targetAmount) || !Array.isArray(r.contributions)) return null;
    if (!missing(r.targetDate) && !text(r.targetDate, 40)) return null;
    if (!missing(r.completedAt) && !text(r.completedAt, 40)) return null;
    const contributions: SavingsGoal['contributions'] = [];
    for (const c of r.contributions as Record<string, unknown>[]) {
      if (!c || typeof c.date !== 'string' || !isRealDate(c.date) || !positive(c.amount)) return null;
      if (!missing(c.transactionId) && !text(c.transactionId)) return null;
      contributions.push({ date: c.date, amount: c.amount, transactionId: (c.transactionId as string | null) ?? undefined });
    }
    return {
      id: r.id, name: r.name, targetAmount: r.targetAmount, contributions,
      targetDate: (r.targetDate as string | null) ?? undefined,
      completedAt: (r.completedAt as string | null) ?? undefined,
    };
  });

  const transactions = parseTransactionImport(raw.transactions);
  for (const [label, rows] of Object.entries({ transactions, categories, budgets, goals })) {
    if (new Set(rows.map((r) => r.id)).size !== rows.length) throw new Error(`The backup lists some ${label} twice.`);
  }
  if (!CURRENCIES.some((c) => c.code === raw.currency)) throw new Error('The backup has an unknown currency.');

  return { transactions, categories, budgets, goals, currency: raw.currency as string };
}
