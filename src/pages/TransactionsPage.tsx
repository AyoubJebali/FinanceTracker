import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Plus, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { currentMonthKey, monthLabel, useMonth } from '../store/useMonth';
import { useCurrency } from '../hooks/useCurrency';
import { isCounted, isRecurringPayment, NOT_COUNTED_IDS, sumAmounts } from '../lib/spending';
import type { Transaction } from '../types';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { MonthPicker } from '../components/ui/MonthPicker';
import { TransactionForm } from '../components/ui/TransactionForm';
import { ImportButton } from '../components/transactions/ImportButton';
import { ResetMonthButton } from '../components/transactions/ResetMonthButton';
import { TransactionRow } from '../components/transactions/TransactionRow';

export function TransactionsPage() {
  const { transactions, categories } = useStore();
  const { format: fmt } = useCurrency();
  const month = useMonth((s) => s.month);
  const [searchParams, setSearchParams] = useSearchParams();
  // 'all', 'income', 'recurring', 'none' (uncategorized) or a category id. Kept in the URL so Back works.
  const filter = searchParams.get('category') ?? 'all';
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (!tx.date.startsWith(`${month}-`)) return false;
        const category = categoryMap.get(tx.categoryId);
        if (filter === 'income' && tx.type !== 'income') return false;
        if (filter === 'recurring' && !isRecurringPayment(tx)) return false;
        if (filter === 'none' && category) return false;
        if (!['all', 'income', 'recurring', 'none'].includes(filter) && tx.categoryId !== filter) return false;
        return !q || `${tx.description ?? ''} ${category?.name ?? 'Uncategorized'}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, month, filter, query, categoryMap]);

  const days = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    visible.forEach((tx) => map.set(tx.date, [...(map.get(tx.date) ?? []), tx]));
    return [...map];
  }, [visible]);

  // Transfers and savings only count when looking at them specifically
  const total = (type: Transaction['type']) =>
    sumAmounts(visible.filter((t) => t.type === type && (isCounted(t) || NOT_COUNTED_IDS.has(filter))));

  const isFiltered = filter !== 'all' || query.trim() !== '';
  function setFilter(value: string) {
    setSearchParams(value === 'all' ? {} : { category: value }, { replace: true });
  }

  const field =
    'border border-gray-200 rounded-xl py-2.5 text-base sm:text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400';

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h1 className="sr-only">Transactions</h1>
        <MonthPicker />
        <div className="flex gap-2">
          <ImportButton />
          <Button onClick={() => setAdding(true)}><Plus size={16} /> Add</Button>
        </div>
      </div>

      <div className="flex gap-2 mb-3">
        <div className="relative flex-1 min-w-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            type="search"
            placeholder="Search"
            aria-label="Search transactions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${field} w-full pl-9 pr-3`}
          />
        </div>
        <select
          aria-label="Filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className={`${field} px-3 max-w-40 cursor-pointer`}
        >
          <option value="all">Everything</option>
          <option value="income">Money in</option>
          <option value="recurring">Recurring</option>
          <optgroup label="Categories">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="none">Uncategorized</option>
          </optgroup>
        </select>
      </div>

      <div className="flex items-center justify-between min-h-9 mb-2 px-1">
        <p className="text-sm text-gray-500 tabular-nums">
          {visible.length} {filter === 'recurring' ? 'recurring payment' : 'transaction'}{visible.length === 1 ? '' : 's'}
          {filter === 'recurring'
            ? <>{' · '}{fmt(total('expense'))} in {monthLabel(month).split(' ')[0]}</>
            : <>{' · '}{fmt(total('income'))} in{' · '}{fmt(total('expense'))} out</>}
        </p>
        {month === currentMonthKey() && <ResetMonthButton />}
      </div>

      {days.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm py-14 text-center">
          <p className="text-sm text-gray-500">{isFiltered ? 'No matches this month.' : 'Nothing here yet.'}</p>
          {isFiltered && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setQuery(''); setFilter('all'); }}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {days.map(([date, txs]) => (
            <section key={date}>
              <h2 className="px-4 py-2 text-xs font-semibold text-gray-500 bg-slate-50 border-y border-gray-100">
                {format(parseISO(date), 'EEEE, MMM d')}
              </h2>
              {txs.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} category={categoryMap.get(tx.categoryId)} onClick={() => setEditing(tx)} />
              ))}
            </section>
          ))}
        </div>
      )}

      {adding && (
        <Modal title="Add transaction" onClose={() => setAdding(false)}>
          <TransactionForm onDone={() => setAdding(false)} />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit transaction" onClose={() => setEditing(null)}>
          <TransactionForm initial={editing} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}
