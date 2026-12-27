import type { Transaction } from '../types';

/** Largest JSON backup file accepted by the Settings import. */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_ITEMS = 10_000;
const MAX_TEXT = 500;
const MAX_ID = 100;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function optionalString(v: unknown, max: number): string | undefined | null {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string' && v.length <= max) return v;
  return null; // null signals invalid
}

/**
 * Validates an untrusted JSON backup and rebuilds every row from explicit, typed fields.
 * Unknown keys are dropped. Throws a user-facing Error on the first invalid row.
 */
export function parseTransactionImport(raw: unknown): Transaction[] {
  if (!Array.isArray(raw)) throw new Error('Expected a JSON array.');
  if (raw.length > MAX_IMPORT_ITEMS) throw new Error(`File has more than ${MAX_IMPORT_ITEMS} transactions.`);

  return raw.map((item, index) => {
    const fail = (): never => {
      throw new Error(`File contains invalid transaction data (row ${index + 1}).`);
    };
    if (!item || typeof item !== 'object' || Array.isArray(item)) return fail();
    const r = item as Record<string, unknown>;

    const id = r.id;
    const amount = r.amount;
    const date = r.date;
    const type = r.type;
    const categoryId = r.categoryId;
    const isRecurring = r.isRecurring;
    if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID) return fail();
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return fail();
    if (typeof date !== 'string' || !isRealDate(date)) return fail();
    if (type !== 'income' && type !== 'expense') return fail();
    if (typeof categoryId !== 'string' || categoryId.length === 0 || categoryId.length > MAX_ID) return fail();
    if (typeof isRecurring !== 'boolean') return fail();

    const description = optionalString(r.description, MAX_TEXT);
    const recurringParentId = optionalString(r.recurringParentId, MAX_ID);
    const recurringEndDate = optionalString(r.recurringEndDate, 10);
    if (description === null || recurringParentId === null) return fail();
    if (recurringEndDate === null || (recurringEndDate !== undefined && !isRealDate(recurringEndDate))) return fail();

    let recurringDayOfMonth: number | undefined;
    if (r.recurringDayOfMonth !== undefined && r.recurringDayOfMonth !== null) {
      const day = r.recurringDayOfMonth;
      if (typeof day !== 'number' || !Number.isInteger(day) || day < 1 || day > 31) return fail();
      recurringDayOfMonth = day;
    }

    return {
      id,
      date,
      amount,
      type,
      categoryId,
      isRecurring,
      description,
      recurringDayOfMonth,
      recurringParentId,
      recurringEndDate,
    };
  });
}
