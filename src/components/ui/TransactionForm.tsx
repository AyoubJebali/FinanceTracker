import { useState } from 'react';
import { format } from 'date-fns';
import { useStore } from '../../store/useStore';
import type { Transaction, TransactionType } from '../../types';
import { Button } from './Button';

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

export function TransactionForm({ initial, onDone }: Props) {
  const { categories, addTransaction, updateTransaction } = useStore();

  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? format(new Date(), 'yyyy-MM-dd'));
  const [categoryId, setCategoryId] = useState(
    initial?.categoryId ??
    ((initial?.type ?? 'expense') === 'income'
      ? 'cat-income'
      : categories.find((c) => c.id !== 'cat-income')?.id ?? '')
  );
  const [description, setDescription] = useState(initial?.description ?? '');
  const [isRecurring, setIsRecurring] = useState(initial?.isRecurring ?? false);
  const [endType, setEndType] = useState<'never' | 'on-date'>(
    initial?.recurringEndDate ? 'on-date' : 'never'
  );
  const [recurringEndDate, setRecurringEndDate] = useState(
    initial?.recurringEndDate ?? ''
  );
  const [errors, setErrors] = useState<FormErrors>({});

  const filtered = categories.filter((c) =>
    type === 'income' ? c.id === 'cat-income' : c.id !== 'cat-income'
  );

  function clearError(field: keyof FormErrors) {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseFloat(amount);
    const newErrors: FormErrors = {};

    if (!parsed || parsed <= 0 || !isFinite(parsed)) newErrors.amount = 'Amount must be greater than zero';
    if (!date) newErrors.date = 'Date is required';
    if (!categoryId) newErrors.category = 'Please add a category first';
    if (isRecurring && endType === 'on-date') {
      if (!recurringEndDate) newErrors.recurringEndDate = 'End date is required';
      else if (recurringEndDate <= date) newErrors.recurringEndDate = 'End date must be after the start date';
    }

    if (Object.keys(newErrors).length > 0) {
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
      recurringEndDate: isRecurring && endType === 'on-date' ? recurringEndDate : undefined,
    };

    if (initial) {
      updateTransaction(initial.id, payload);
    } else {
      addTransaction(payload);
    }
    onDone();
  }

  const labelClass = 'block text-sm font-medium text-gray-600 mb-1.5';
  const inputClass =
    'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors bg-gray-50/50';
  const inputErrorClass =
    'w-full border border-rose-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300/40 focus:border-rose-400 transition-colors bg-rose-50/30';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Type toggle */}
      <div>
        <label className={labelClass}>Type</label>
        <div className="flex rounded-xl border border-gray-200 overflow-hidden bg-gray-50">
          {(['expense', 'income'] as TransactionType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setCategoryId(
                  t === 'income'
                    ? 'cat-income'
                    : categories.find((c) => c.id !== 'cat-income')?.id ?? ''
                );
                clearError('category');
              }}
              className={`flex-1 py-2.5 text-sm font-semibold transition-all cursor-pointer capitalize ${
                type === t
                  ? t === 'expense'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'bg-emerald-500 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Amount */}
      <div>
        <label className={labelClass}>Amount</label>
        <input
          className={errors.amount ? inputErrorClass : inputClass}
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => { setAmount(e.target.value); clearError('amount'); }}
          autoFocus
        />
        {errors.amount && (
          <p className="text-rose-500 text-xs mt-1">{errors.amount}</p>
        )}
      </div>

      {/* Date */}
      <div>
        <label className={labelClass}>Date</label>
        <input
          className={errors.date ? inputErrorClass : inputClass}
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); clearError('date'); }}
        />
        {errors.date && (
          <p className="text-rose-500 text-xs mt-1">{errors.date}</p>
        )}
      </div>

      {/* Category */}
      <div>
        <label className={labelClass}>Category</label>
        <select
          className={errors.category ? inputErrorClass : inputClass}
          value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); clearError('category'); }}
        >
          {filtered.length === 0 ? (
            <option value="">No categories available</option>
          ) : (
            filtered.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))
          )}
        </select>
        {errors.category && (
          <p className="text-rose-500 text-xs mt-1">{errors.category}</p>
        )}
      </div>

      {/* Description */}
      <div>
        <label className={labelClass}>
          Description <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <input
          className={inputClass}
          type="text"
          placeholder="e.g. Monthly rent"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {/* Recurring */}
      <div className={`rounded-xl bg-gray-50 border border-gray-100 overflow-hidden ${initial?.recurringParentId ? 'opacity-60' : ''}`}>
        <label className={`flex items-center gap-3 select-none p-3 ${initial?.recurringParentId ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
          <input
            type="checkbox"
            checked={isRecurring}
            disabled={!!initial?.recurringParentId}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="w-4 h-4 rounded accent-indigo-600"
          />
          <div>
            <span className="text-sm font-medium text-gray-700">Repeats monthly</span>
            <p className="text-xs text-gray-400 mt-0.5">
              {initial?.recurringParentId
                ? 'Auto-generated — edit the original recurring transaction'
                : 'Auto-logged every month on the same day'}
            </p>
          </div>
        </label>

        {isRecurring && !initial?.recurringParentId && (
          <div className="px-3 pb-3 border-t border-gray-100 pt-3 flex flex-col gap-2">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Ends</p>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="radio"
                name="endType"
                value="never"
                checked={endType === 'never'}
                onChange={() => setEndType('never')}
                className="accent-indigo-600"
              />
              <span className="text-sm text-gray-700">Never (runs indefinitely)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="radio"
                name="endType"
                value="on-date"
                checked={endType === 'on-date'}
                onChange={() => {
                  setEndType('on-date');
                  if (!recurringEndDate) {
                    const d = new Date(date || Date.now());
                    d.setFullYear(d.getFullYear() + 1);
                    setRecurringEndDate(format(d, 'yyyy-MM-dd'));
                  }
                }}
                className="accent-indigo-600"
              />
              <span className="text-sm text-gray-700">On date</span>
            </label>
            {endType === 'on-date' && (
              <div className="ml-5">
                <input
                  className={errors.recurringEndDate ? inputErrorClass : inputClass}
                  type="date"
                  value={recurringEndDate}
                  min={date || undefined}
                  onChange={(e) => {
                    setRecurringEndDate(e.target.value);
                    clearError('recurringEndDate');
                  }}
                />
                {errors.recurringEndDate && (
                  <p className="text-rose-500 text-xs mt-1">{errors.recurringEndDate}</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{initial ? 'Save changes' : 'Add transaction'}</Button>
      </div>
    </form>
  );
}
