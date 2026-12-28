import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useCurrency } from '../../hooks/useCurrency';
import { parseAmount } from '../../lib/parseAmount';
import type { Transaction, TransactionType } from '../../types';
import { Button } from './Button';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  initial?: Transaction;
  onDone: () => void;
}

interface FormErrors {
  amount?: string;
  date?: string;
  category?: string;
  recurringEndDate?: string;
}

const INCOME_ID = 'cat-income';
const SHORT_LIST = 8;

export function TransactionForm({ initial, onDone }: Props) {
  const { categories, transactions, addTransaction, updateTransaction, deleteTransaction } = useStore();
  const { symbol } = useCurrency();

  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? format(new Date(), 'yyyy-MM-dd'));
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '');
  // Once the user picks a category, typing a description no longer changes it
  const [categoryPicked, setCategoryPicked] = useState(!!initial);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [isRecurring, setIsRecurring] = useState(initial?.isRecurring ?? false);
  const [recurringEndDate, setRecurringEndDate] = useState(initial?.recurringEndDate ?? '');
  const [errors, setErrors] = useState<FormErrors>({});
  const [showAll, setShowAll] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isCopy = !!initial?.recurringParentId;
  const copies = initial ? transactions.filter((t) => t.recurringParentId === initial.id).length : 0;

  // Most used first, so the usual ones are one tap away
  const uses = useMemo(() => {
    const map = new Map<string, number>();
    transactions.forEach((t) => {
      if (t.type === type) map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + 1);
    });
    return map;
  }, [transactions, type]);
  const allOptions = categories
    .filter((c) => type === 'income' || c.id !== INCOME_ID || c.id === categoryId)
    .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
  const options = allOptions.filter((c, i) => showAll || i < SHORT_LIST || c.id === categoryId);

  // Past descriptions of this type, newest first, with the category last used for each
  const history = useMemo(() => {
    const map = new Map<string, { text: string; categoryId: string }>();
    [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date))
      .forEach((t) => {
        const text = t.description?.trim();
        if (t.type === type && text && !map.has(text.toLowerCase()))
          map.set(text.toLowerCase(), { text, categoryId: t.categoryId });
      });
    return map;
  }, [transactions, type]);

  function clearError(field: keyof FormErrors) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleType(t: TransactionType) {
    if (t === type) return;
    setType(t);
    setCategoryId(t === 'income' && categories.some((c) => c.id === INCOME_ID) ? INCOME_ID : '');
    setCategoryPicked(false);
    clearError('category');
  }

  function handleDescription(value: string) {
    setDescription(value);
    if (categoryPicked) return;
    const known = history.get(value.trim().toLowerCase());
    if (known && categories.some((c) => c.id === known.categoryId)) {
      setCategoryId(known.categoryId);
      clearError('category');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseAmount(amount);
    const newErrors: FormErrors = {};
    if (parsed === null) newErrors.amount = 'Enter an amount, like 12.50';
    if (!date) newErrors.date = 'Pick a date';
    if (!categories.some((c) => c.id === categoryId)) newErrors.category = 'Pick a category';
    if (isRecurring && recurringEndDate && recurringEndDate <= date)
      newErrors.recurringEndDate = 'Must be after the date above';

    if (parsed === null || Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const payload = {
      type,
      amount: parsed,
      date,
      categoryId,
      description: description.trim() || undefined,
      isRecurring,
      recurringDayOfMonth: isRecurring ? Number(date.split('-')[2]) : undefined,
      recurringEndDate: isRecurring && recurringEndDate ? recurringEndDate : undefined,
    };
    if (initial) updateTransaction(initial.id, payload);
    else addTransaction(payload);
    onDone();
  }

  const labelClass = 'block text-sm font-medium text-gray-700 mb-1.5';
  const inputClass = (error?: string) =>
    `w-full border rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 transition-colors ${
      error
        ? 'border-rose-300 focus:ring-rose-300/40 focus:border-rose-400'
        : 'border-gray-200 focus:ring-indigo-500/30 focus:border-indigo-400'
    }`;
  const errorText = (msg?: string) => msg && <p role="alert" className="text-rose-600 text-xs mt-1">{msg}</p>;

  if (initial && confirmDelete) {
    return (
      <div>
        <p className="text-sm text-gray-600 mb-6">
          Delete <strong>{initial.description || 'this transaction'}</strong>?
          {copies > 0 && ` Its ${copies} monthly repeat${copies === 1 ? '' : 's'} will be deleted too.`}{' '}
          This cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Back</Button>
          <Button variant="danger" onClick={() => { deleteTransaction(initial.id); onDone(); }}>Delete</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex rounded-xl border border-gray-200 overflow-hidden" role="group" aria-label="Type">
        {(['expense', 'income'] as TransactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => handleType(t)}
            className={`flex-1 py-2.5 text-sm font-semibold transition-colors cursor-pointer capitalize ${
              type === t ? 'bg-indigo-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="tx-amount" className={labelClass}>Amount ({symbol})</label>
        <input
          id="tx-amount"
          className={`${inputClass(errors.amount)} font-semibold`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(e) => { setAmount(e.target.value); clearError('amount'); }}
          autoFocus
        />
        {errorText(errors.amount)}
      </div>

      <div>
        <label htmlFor="tx-description" className={labelClass}>What was it?</label>
        <input
          id="tx-description"
          className={inputClass()}
          type="text"
          list="tx-history"
          maxLength={500}
          autoComplete="off"
          placeholder={type === 'income' ? 'e.g. Salary' : 'e.g. REWE'}
          value={description}
          onChange={(e) => handleDescription(e.target.value)}
        />
        <datalist id="tx-history">
          {[...history.values()].slice(0, 100).map((h) => <option key={h.text} value={h.text} />)}
        </datalist>
      </div>

      <div role="group" aria-label="Category">
        <span className={labelClass}>Category</span>
        <div className="flex flex-wrap gap-2">
          {options.map((c) => {
            const active = c.id === categoryId;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => { setCategoryId(c.id); setCategoryPicked(true); clearError('category'); }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 font-semibold'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <CategoryIcon iconName={c.icon} color={c.color} size={14} />
                {c.name}
              </button>
            );
          })}
          {options.length < allOptions.length && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="px-3 py-2 rounded-xl text-sm font-medium text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
            >
              More…
            </button>
          )}
        </div>
        {errorText(errors.category)}
      </div>

      <div>
        <label htmlFor="tx-date" className={labelClass}>Date</label>
        <input
          id="tx-date"
          className={inputClass(errors.date)}
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); clearError('date'); }}
        />
        {errorText(errors.date)}
      </div>

      {isCopy ? (
        <p className="text-xs text-gray-500">Added automatically. To stop it, edit the first transaction in the series.</p>
      ) : (
        <div>
          <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="w-4 h-4 accent-indigo-600"
            />
            Repeats every month
          </label>
          {isRecurring && (
            <div className="mt-3">
              <label htmlFor="tx-end" className={labelClass}>
                Until <span className="text-gray-500 font-normal">(optional)</span>
              </label>
              <input
                id="tx-end"
                className={inputClass(errors.recurringEndDate)}
                type="date"
                value={recurringEndDate}
                onChange={(e) => { setRecurringEndDate(e.target.value); clearError('recurringEndDate'); }}
              />
              {errorText(errors.recurringEndDate)}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        {initial && (
          <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} /> Delete
          </Button>
        )}
        <Button type="submit" className="ml-auto">{initial ? 'Save' : 'Add'}</Button>
      </div>
    </form>
  );
}
