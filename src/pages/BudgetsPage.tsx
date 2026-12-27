import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { useStore } from '../store/useStore';
import { monthLabel, useMonth } from '../store/useMonth';
import { useCurrency } from '../hooks/useCurrency';
import { parseAmount } from '../lib/parseAmount';
import { NOT_COUNTED_IDS } from '../lib/spending';
import type { Category } from '../types';
import { Button } from '../components/ui/Button';
import { MonthPicker } from '../components/ui/MonthPicker';
import { CategoryIcon } from '../components/ui/CategoryIcon';

export function BudgetsPage() {
  const { categories, transactions, budgets, upsertBudget, deleteBudget } = useStore();
  const { format: fmt } = useCurrency();
  const month = useMonth((s) => s.month);

  const spentBy = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.date.startsWith(`${month}-`))
        map[tx.categoryId] = (map[tx.categoryId] ?? 0) + tx.amount;
    }
    return map;
  }, [transactions, month]);

  const rows = categories.filter((c) => c.id !== 'cat-income' && !NOT_COUNTED_IDS.has(c.id));
  const known = new Set(rows.map((c) => c.id));
  const limits = budgets.filter((b) => b.month === month && known.has(b.categoryId));
  const totalLimit = limits.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalSpent = limits.reduce((s, b) => s + (spentBy[b.categoryId] ?? 0), 0);

  // Limits are stored per month, so offer the last ones used when this month has none
  const lastMonth = budgets
    .filter((b) => b.month < month && known.has(b.categoryId))
    .map((b) => b.month)
    .sort()
    .at(-1);

  function copyLimits() {
    budgets
      .filter((b) => b.month === lastMonth && known.has(b.categoryId))
      .forEach((b) => upsertBudget({ categoryId: b.categoryId, monthlyLimit: b.monthlyLimit, month }));
  }

  function save(categoryId: string, value: number | null) {
    const existing = limits.find((b) => b.categoryId === categoryId);
    if (value === null) {
      if (existing) deleteBudget(existing.id);
    } else if (value !== existing?.monthlyLimit) {
      upsertBudget({ categoryId, monthlyLimit: value, month });
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="sr-only">Budgets</h1>
      <div className="mb-5 flex"><MonthPicker /></div>

      <p className="text-sm text-gray-500 mb-4 px-1">
        {limits.length > 0
          ? <>Spent <strong className="text-gray-900">{fmt(totalSpent)}</strong> of {fmt(totalLimit)} in limited categories.</>
          : 'Type a monthly limit next to any category. Leave it empty for no limit.'}
      </p>

      {limits.length === 0 && lastMonth && (
        <Button variant="secondary" className="mb-4" onClick={copyLimits}>
          <Copy size={15} /> Use limits from {monthLabel(lastMonth)}
        </Button>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100">
        {rows.map((cat) => (
          <BudgetRow
            // Remount when the month or saved limit changes, so the field always shows the saved value
            key={`${cat.id}-${month}-${limits.find((b) => b.categoryId === cat.id)?.monthlyLimit ?? ''}`}
            category={cat}
            spent={spentBy[cat.id] ?? 0}
            limit={limits.find((b) => b.categoryId === cat.id)?.monthlyLimit}
            onSave={(value) => save(cat.id, value)}
          />
        ))}
      </div>
    </div>
  );
}

function BudgetRow({ category, spent, limit, onSave }: {
  category: Category;
  spent: number;
  limit?: number;
  onSave: (value: number | null) => void;
}) {
  const { symbol, format: fmt } = useCurrency();
  const saved = limit === undefined ? '' : String(limit);
  const [value, setValue] = useState(saved);
  const over = limit !== undefined && spent > limit;

  function commit() {
    if (value.trim() === '') return onSave(null);
    const parsed = parseAmount(value);
    if (parsed === null) setValue(saved);
    else onSave(parsed);
  }

  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-3">
        <CategoryIcon iconName={category.icon} color={category.color} size={16} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{category.name}</p>
          <p className={`text-xs tabular-nums ${over ? 'text-rose-600 font-medium' : 'text-gray-500'}`}>
            {limit === undefined
              ? `${fmt(spent)} spent`
              : over
              ? `${fmt(spent)} spent, ${fmt(spent - limit)} over`
              : `${fmt(spent)} spent, ${fmt(limit - spent)} left`}
          </p>
        </div>
        <span className="text-sm text-gray-400" aria-hidden="true">{symbol}</span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="No limit"
          aria-label={`Monthly limit for ${category.name}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          className="w-24 border border-gray-200 rounded-xl px-3 py-2 text-base sm:text-sm text-right focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
        />
      </div>
      {limit !== undefined && (
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mt-2.5">
          <div
            className="h-full rounded-full"
            style={{ width: `${Math.min((spent / limit) * 100, 100)}%`, backgroundColor: over ? '#e11d48' : category.color }}
          />
        </div>
      )}
    </div>
  );
}
