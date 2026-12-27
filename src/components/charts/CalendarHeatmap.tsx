import { useMemo, useState } from 'react';
import type { Transaction, Category } from '../../types';
import { getDailyExpenseTotals, getDailySpendFence } from '../../lib/aggregations';
import { CategoryIcon } from '../ui/CategoryIcon';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Sequential indigo ramp, light → dark; index 0 is the "no spending" cell.
const BIN_COLORS = ['#f3f4f6', '#e0e7ff', '#a5b4fc', '#6366f1', '#3730a3'];
const DARK_BINS = new Set([3, 4]);

interface DayCell {
  day: number;
  key: string; // 'YYYY-MM-DD'
  total: number;
  bin: number;
  isFlagged: boolean;
  isFuture: boolean;
}

interface Props {
  transactions: Transaction[];
  categories: Category[];
  month: number; // 0-based
  year: number;
  fmtCurrency: (n: number) => string;
}

export function CalendarHeatmap({ transactions, categories, month, year, fmtCurrency }: Props) {
  const dailyTotals = useMemo(() => getDailyExpenseTotals(transactions), [transactions]);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  // Fence over the trailing 6 months (ending with the selected month) so a
  // single sparse month doesn't decide what "usual" means.
  const fence = useMemo(() => {
    const start = new Date(year, month - 5, 1);
    const end = new Date(year, month + 1, 0);
    const startKey = toKey(start);
    const endKey = toKey(end);
    const window = Object.entries(dailyTotals)
      .filter(([k]) => k >= startKey && k <= endKey)
      .map(([, v]) => v);
    return getDailySpendFence(window);
  }, [dailyTotals, month, year]);

  const { cells, leadingBlanks } = useMemo(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthKeys = Array.from({ length: daysInMonth }, (_, i) =>
      toKey(new Date(year, month, i + 1))
    );
    const nonZero = monthKeys.map((k) => dailyTotals[k] ?? 0).filter((v) => v > 0);
    const thresholds = [quantile(nonZero, 0.25), quantile(nonZero, 0.5), quantile(nonZero, 0.75)];
    const todayKey = toKey(new Date());

    const cells: DayCell[] = monthKeys.map((key, i) => {
      const total = dailyTotals[key] ?? 0;
      let bin = 0;
      if (total > 0) {
        bin = 1 + thresholds.filter((t) => total > t).length;
      }
      return {
        day: i + 1,
        key,
        total,
        bin,
        isFlagged: fence !== null && total > fence,
        isFuture: key > todayKey,
      };
    });
    // Monday-first column offset
    const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7;
    return { cells, leadingBlanks };
  }, [dailyTotals, fence, month, year]);

  // Last hovered day stays selected so the detail panel doesn't flicker away.
  // Defaults to the most recent day with spending in the visible month.
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selected = useMemo(() => {
    const byKey = selectedKey && cells.find((c) => c.key === selectedKey);
    if (byKey) return byKey;
    return [...cells].reverse().find((c) => c.total > 0 && !c.isFuture) ?? null;
  }, [cells, selectedKey]);

  const dayTransactions = useMemo(() => {
    if (!selected) return [];
    return transactions
      .filter((t) => t.type === 'expense' && t.date.slice(0, 10) === selected.key)
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, selected]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-800">Daily Spending</h2>
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            Less
            {BIN_COLORS.map((c) => (
              <span key={c} className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: c }} />
            ))}
            More
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm inline-block ring-2 ring-rose-400 bg-white" />
            Unusually high
          </div>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Calendar grid */}
        <div className="flex-1 max-w-md">
          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {WEEKDAYS.map((d, i) => (
              <span key={i} className="text-center text-[10px] font-medium text-gray-400">{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: leadingBlanks }, (_, i) => <span key={`blank-${i}`} />)}
            {cells.map((cell) => (
              <div
                key={cell.key}
                onMouseEnter={() => setSelectedKey(cell.key)}
                className={`aspect-square rounded-md flex items-center justify-center text-[10px] font-medium cursor-default ${
                  cell.isFlagged ? 'ring-2 ring-rose-400' : ''
                } ${
                  selected?.key === cell.key && !cell.isFlagged ? 'ring-2 ring-gray-300' : ''
                } ${DARK_BINS.has(cell.bin) ? 'text-white' : 'text-gray-500'} ${
                  cell.isFuture ? 'opacity-40' : ''
                }`}
                style={{ backgroundColor: BIN_COLORS[cell.bin] }}
              >
                {cell.day}
              </div>
            ))}
          </div>
        </div>

        {/* Day detail panel */}
        <div className="flex-1 min-w-0 border-l border-gray-100 pl-6">
          {!selected ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-sm text-gray-400">Hover a day to see its transactions.</p>
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between mb-1">
                <p className="text-sm font-semibold text-gray-800">{formatDay(selected.key)}</p>
                <p className="text-sm font-bold text-gray-900 tabular-nums">
                  {selected.total > 0 ? fmtCurrency(selected.total) : '—'}
                </p>
              </div>
              {selected.isFlagged && (
                <p className="text-xs text-rose-500 font-medium mb-2">Above your usual daily range</p>
              )}
              {dayTransactions.length === 0 ? (
                <p className="text-sm text-gray-400 mt-3">
                  {selected.isFuture ? 'This day is in the future.' : 'No spending this day.'}
                </p>
              ) : (
                <ul className="divide-y divide-gray-50 mt-1 max-h-56 overflow-y-auto">
                  {dayTransactions.map((tx) => {
                    const cat = categoryMap[tx.categoryId];
                    return (
                      <li key={tx.id} className="flex items-center gap-2.5 py-2">
                        {cat && (
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                            style={{ backgroundColor: cat.color + '18' }}
                          >
                            <CategoryIcon iconName={cat.icon} color={cat.color} size={13} />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-700 truncate">
                            {tx.description || cat?.name || 'Transaction'}
                          </p>
                          {cat && (
                            <p className="text-xs mt-0.5" style={{ color: cat.color }}>{cat.name}</p>
                          )}
                        </div>
                        <span className="text-sm font-semibold text-gray-900 shrink-0 tabular-nums">
                          {fmtCurrency(tx.amount)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function toKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function quantile(sortedInput: number[], q: number): number {
  if (sortedInput.length === 0) return 0;
  const sorted = [...sortedInput].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base] + (sorted[base + 1] !== undefined ? rest * (sorted[base + 1] - sorted[base]) : 0);
}

function formatDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}
