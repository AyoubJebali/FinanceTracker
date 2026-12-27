import { RefreshCw } from 'lucide-react';
import { useCurrency } from '../../hooks/useCurrency';
import { CategoryIcon } from '../ui/CategoryIcon';
import { isCounted } from '../../lib/spending';
import type { Category, Transaction } from '../../types';

interface Props {
  tx: Transaction;
  category?: Category;
  /** Extra text after the category, such as the date. */
  detail?: string;
  onClick: () => void;
}

export function TransactionRow({ tx, category, detail, onClick }: Props) {
  const { format } = useCurrency();
  const color = category?.color ?? '#94a3b8';
  const categoryName = category?.name ?? 'Uncategorized';

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 focus:outline-none focus-visible:bg-indigo-50 transition-colors cursor-pointer"
    >
      <span
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: color + '18' }}
      >
        <CategoryIcon iconName={category?.icon ?? 'MoreHorizontal'} color={color} size={16} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-gray-800 truncate">{tx.description || categoryName}</span>
        <span className="flex items-center gap-1.5 text-xs text-gray-500 mt-0.5">
          {categoryName}{detail && ` · ${detail}`}
          {(tx.isRecurring || !!tx.recurringParentId) && (
            <RefreshCw size={11} className="text-indigo-400" aria-label="Repeats monthly" />
          )}
        </span>
      </span>
      <span className={`text-sm font-semibold tabular-nums shrink-0 ${!isCounted(tx) ? 'text-gray-500' : tx.type === 'income' ? 'text-emerald-600' : 'text-gray-900'}`}>
        {tx.type === 'income' ? '+' : '-'}{format(tx.amount)}
      </span>
    </button>
  );
}
