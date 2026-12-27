import { useState, useMemo } from 'react';
import { parseISO } from 'date-fns';
import { AlertTriangle, Trash2, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useCurrency } from '../hooks/useCurrency';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import type { Budget } from '../types';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function toInputs(budgets: Budget[], monthKey: string): Record<string, string> {
  const map: Record<string, string> = {};
  budgets.filter((b) => b.month === monthKey).forEach((b) => {
    map[b.categoryId] = String(b.monthlyLimit);
  });
  return map;
}

function progressColor(pct: number) {
  if (pct >= 1)   return 'bg-rose-500';
  if (pct >= 0.8) return 'bg-amber-500';
  return 'bg-emerald-500';
}

function statusLabel(pct: number) {
  if (pct >= 1)   return { text: 'Over budget', color: 'text-rose-600 bg-rose-50 border-rose-200' };
  if (pct >= 0.8) return { text: 'Near limit', color: 'text-amber-600 bg-amber-50 border-amber-200' };
  return { text: 'On track', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
}

export function BudgetsPage() {
  const { categories, transactions, budgets, upsertBudget, deleteBudget } = useStore();
  const { symbol, format: fmt } = useCurrency();

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  const isCurrentMonth = month === now.getMonth() && year === now.getFullYear();

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  }
  function nextMonth() {
    if (isCurrentMonth) return;
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  }

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.id !== 'cat-income'),
    [categories]
  );

  const spendMap = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.forEach((tx) => {
      if (tx.type !== 'expense') return;
      const d = parseISO(tx.date);
      if (d.getMonth() !== month || d.getFullYear() !== year) return;
      map[tx.categoryId] = (map[tx.categoryId] ?? 0) + tx.amount;
    });
    return map;
  }, [transactions, month, year]);

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.month === monthKey),
    [budgets, monthKey]
  );

  const [inputs, setInputs] = useState<Record<string, string>>(() => toInputs(budgets, monthKey));

  // Re-sync the inputs when the month or the budgets change. This adjusts state during
  // render rather than in an effect, so there is no extra render pass.
  const [syncedFrom, setSyncedFrom] = useState({ budgets, monthKey });
  if (syncedFrom.budgets !== budgets || syncedFrom.monthKey !== monthKey) {
    setSyncedFrom({ budgets, monthKey });
    setInputs(toInputs(budgets, monthKey));
  }

  function handleChange(categoryId: string, value: string) {
    setInputs((prev) => ({ ...prev, [categoryId]: value }));
  }

  function handleSave(categoryId: string) {
    const raw = inputs[categoryId];
    const val = parseFloat(raw);
    if (!raw || isNaN(val) || val <= 0) {
      const existing = monthBudgets.find((b) => b.categoryId === categoryId);
      if (existing) deleteBudget(existing.id);
      setInputs((prev) => { const n = { ...prev }; delete n[categoryId]; return n; });
      return;
    }
    upsertBudget({ categoryId, monthlyLimit: val, month: monthKey });
  }

  function handleRemove(categoryId: string) {
    const existing = monthBudgets.find((b) => b.categoryId === categoryId);
    if (existing) deleteBudget(existing.id);
    setInputs((prev) => { const n = { ...prev }; delete n[categoryId]; return n; });
  }

  const totalBudgeted = monthBudgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalSpent    = monthBudgets.reduce((s, b) => s + (spendMap[b.categoryId] ?? 0), 0);
  const remaining     = Math.max(totalBudgeted - totalSpent, 0);
  const overCount     = monthBudgets.filter((b) => (spendMap[b.categoryId] ?? 0) > b.monthlyLimit).length;
  const overallPct    = totalBudgeted > 0 ? totalSpent / totalBudgeted : 0;

  const inputClass =
    'w-28 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 text-right bg-gray-50/50 transition-colors';

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Budgets</h1>
          <p className="text-sm text-gray-400 mt-0.5">Set monthly spending limits per category</p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl shadow-sm px-1 py-1">
          <button
            onClick={prevMonth}
            aria-label="Previous month"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-sm font-medium text-gray-700 px-2 min-w-32 text-center">
            {MONTHS[month]} {year}
          </span>
          <button
            onClick={nextMonth}
            disabled={isCurrentMonth}
            aria-label="Next month"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Summary strip */}
      {monthBudgets.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-4 mb-5">
            {[
              { label: 'Total budgeted', value: fmt(totalBudgeted), color: 'text-gray-900' },
              { label: 'Total spent',    value: fmt(totalSpent),    color: overallPct >= 1 ? 'text-rose-600' : overallPct >= 0.8 ? 'text-amber-600' : 'text-gray-900' },
              { label: 'Remaining',      value: fmt(remaining),      color: remaining === 0 ? 'text-rose-600' : 'text-emerald-600' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-xl font-bold tabular-nums ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Overall budget progress */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4 mb-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Overall spending</span>
              <span className={`text-sm font-bold tabular-nums ${overallPct >= 1 ? 'text-rose-600' : overallPct >= 0.8 ? 'text-amber-600' : 'text-emerald-600'}`}>
                {Math.round(overallPct * 100)}% used
              </span>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${progressColor(overallPct)}`}
                style={{ width: `${Math.min(overallPct * 100, 100)}%` }}
              />
            </div>
          </div>
        </>
      )}

      {/* Overspend alert */}
      {overCount > 0 && (
        <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3.5 mb-5">
          <AlertTriangle size={16} className="text-rose-500 mt-0.5 shrink-0" />
          <p className="text-sm text-rose-700 font-medium">
            {overCount === 1
              ? '1 category has exceeded its budget this month.'
              : `${overCount} categories have exceeded their budget this month.`}
            {' '}<span className="font-normal text-rose-600">Review and adjust your limits below.</span>
          </p>
        </div>
      )}

      {/* Category rows */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
        {expenseCategories.map((cat) => {
          const budget  = monthBudgets.find((b) => b.categoryId === cat.id);
          const spent   = spendMap[cat.id] ?? 0;
          const limit   = budget?.monthlyLimit ?? 0;
          const pct     = limit > 0 ? spent / limit : 0;
          const isOver  = limit > 0 && spent > limit;
          const inputVal = inputs[cat.id] ?? '';
          const status  = limit > 0 ? statusLabel(pct) : null;

          return (
            <div key={cat.id} className="px-5 py-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cat.color + '18' }}
                >
                  <CategoryIcon iconName={cat.icon} color={cat.color} size={15} />
                </div>
                <span className="flex-1 text-sm font-semibold text-gray-800">{cat.name}</span>

                {/* Status badge */}
                {status && (
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${status.color}`}>
                    {status.text}
                  </span>
                )}

                {/* Spent info */}
                {limit > 0 ? (
                  <span className={`text-sm font-medium tabular-nums ${isOver ? 'text-rose-600 font-bold' : 'text-gray-500'}`}>
                    {fmt(spent)} <span className="text-gray-300">/</span> {fmt(limit)}
                  </span>
                ) : (
                  <span className="text-xs text-gray-400">
                    {spent > 0 ? `${fmt(spent)} spent` : 'No limit set'}
                  </span>
                )}

                {/* Budget input */}
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-gray-400">{symbol}</span>
                  <input
                    className={inputClass}
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="—"
                    aria-label={`Budget limit for ${cat.name}`}
                    value={inputVal}
                    onChange={(e) => handleChange(cat.id, e.target.value)}
                    onBlur={() => handleSave(cat.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                  />
                </div>

                {/* Remove / done button */}
                {budget ? (
                  <button
                    onClick={() => handleRemove(cat.id)}
                    className="p-1.5 rounded-lg text-gray-300 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Remove budget"
                  >
                    <Trash2 size={14} />
                  </button>
                ) : (
                  <div className="w-8" />
                )}
              </div>

              {/* Progress bar */}
              {limit > 0 && (
                <div className="mt-3 ml-12">
                  <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${progressColor(pct)}`}
                      style={{ width: `${Math.min(pct * 100, 100)}%` }}
                    />
                  </div>
                  {isOver && (
                    <p className="text-xs text-rose-500 mt-1.5 flex items-center gap-1">
                      <AlertTriangle size={11} />
                      Over by {fmt(spent - limit)}
                    </p>
                  )}
                  {!isOver && pct >= 0.8 && (
                    <p className="text-xs text-amber-500 mt-1.5 flex items-center gap-1">
                      <AlertTriangle size={11} />
                      {fmt(limit - spent)} remaining
                    </p>
                  )}
                  {!isOver && pct < 0.8 && spent > 0 && (
                    <p className="text-xs text-emerald-500 mt-1.5 flex items-center gap-1">
                      <CheckCircle2 size={11} />
                      {fmt(limit - spent)} remaining
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-gray-400 text-center mt-4">
        Enter a limit and press Enter or click away to save · Clear the field to remove a budget
      </p>
    </div>
  );
}
