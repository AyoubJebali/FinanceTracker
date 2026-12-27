import { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Plus, Pencil, Trash2, RefreshCw, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { useCurrency } from '../hooks/useCurrency';
import type { Transaction } from '../types';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { TransactionForm } from '../components/ui/TransactionForm';
import { CategoryIcon } from '../components/ui/CategoryIcon';

type SortKey = 'date' | 'amount';
type SortDir = 'asc' | 'desc';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

export function TransactionsPage() {
  const { transactions, categories, deleteTransaction } = useStore();
  const { symbol, format: fmtCurrency } = useCurrency();
  const [searchParams] = useSearchParams();

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const p = searchParams.get('month');
    return p !== null ? Number(p) : now.getMonth();
  });
  const [selectedYear, setSelectedYear] = useState(() => {
    const p = searchParams.get('year');
    return p !== null ? Number(p) : now.getFullYear();
  });
  const [typeFilter, setTypeFilter]         = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') ?? 'all');
  const [sortKey, setSortKey]               = useState<SortKey>('date');
  const [sortDir, setSortDir]               = useState<SortDir>('desc');
  const [recurringFilter, setRecurringFilter] = useState<'all' | 'recurring' | 'non-recurring'>('all');
  const [searchQuery, setSearchQuery]         = useState('');
  const [showForm, setShowForm]             = useState(false);
  const [editing, setEditing]               = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget]     = useState<Transaction | null>(null);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  }

  const isCurrentMonth = selectedMonth === now.getMonth() && selectedYear === now.getFullYear();

  function prevMonth() {
    if (selectedMonth === 0) { setSelectedMonth(11); setSelectedYear((y) => y - 1); }
    else setSelectedMonth((m) => m - 1);
  }
  function nextMonth() {
    if (isCurrentMonth) return;
    if (selectedMonth === 11) { setSelectedMonth(0); setSelectedYear((y) => y + 1); }
    else setSelectedMonth((m) => m + 1);
  }

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const base = transactions.filter((tx) => {
      const d = parseISO(tx.date);
      if (d.getMonth() !== selectedMonth || d.getFullYear() !== selectedYear) return false;
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      const isRecurringTx = tx.isRecurring || !!tx.recurringParentId;
      if (recurringFilter === 'recurring' && !isRecurringTx) return false;
      if (recurringFilter === 'non-recurring' && isRecurringTx) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const catName = categoryMap[tx.categoryId]?.name?.toLowerCase() ?? '';
        if (!tx.description?.toLowerCase().includes(q) && !catName.includes(q)) return false;
      }
      return true;
    });
    return base.sort((a, b) => {
      const cmp = sortKey === 'date' ? a.date.localeCompare(b.date) : a.amount - b.amount;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [transactions, selectedMonth, selectedYear, typeFilter, categoryFilter, recurringFilter, searchQuery, categoryMap, sortKey, sortDir]);

  const totals = useMemo(() => {
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const selectClass =
    'border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 cursor-pointer transition-colors';

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
          <p className="text-sm text-gray-400 mt-0.5">{filtered.length} entr{filtered.length !== 1 ? 'ies' : 'y'}</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Month navigator */}
          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl shadow-sm px-1 py-1">
            <button
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="text-sm font-medium text-gray-700 px-2 min-w-32 text-center">
              {MONTHS[selectedMonth]} {selectedYear}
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
          <Button onClick={() => setShowForm(true)}>
            <Plus size={15} /> Add transaction
          </Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-4 mb-5">
        {[
          { label: 'Income', value: totals.income, color: 'text-emerald-600', sign: '+' },
          { label: 'Expenses', value: totals.expense, color: 'text-rose-500', sign: '-' },
          { label: 'Net', value: totals.net, color: totals.net >= 0 ? 'text-indigo-600' : 'text-rose-500', sign: totals.net >= 0 ? '' : '-' },
        ].map(({ label, value, color, sign }) => (
          <div key={label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">{label}</p>
            <p className={`text-xl font-bold tabular-nums ${color}`}>
              {sign}{symbol}{Math.abs(value).toFixed(2)}
            </p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Search by description or category…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-9 py-2 text-sm border border-gray-200 rounded-xl bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {/* Type filter — pill toggles */}
        <div className="flex items-center bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          {(['all', 'income', 'expense'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-2 text-xs font-semibold transition-all cursor-pointer capitalize ${
                typeFilter === t
                  ? t === 'income'
                    ? 'bg-emerald-500 text-white'
                    : t === 'expense'
                    ? 'bg-rose-500 text-white'
                    : 'bg-indigo-600 text-white'
                  : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <select
          className={selectClass}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        <div className="flex items-center bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          {([
            { value: 'all', label: 'All' },
            { value: 'recurring', label: 'Recurring' },
            { value: 'non-recurring', label: 'One-time' },
          ] as const).map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setRecurringFilter(value)}
              className={`px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                recurringFilter === value
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-10 h-10 bg-gray-50 rounded-2xl flex items-center justify-center mb-3">
              <Plus size={18} className="text-gray-300" />
            </div>
            <p className="text-sm text-gray-400 mb-3">No transactions found.</p>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(true)}>
              <Plus size={14} /> Add one
            </Button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <SortTh label="Date"   col="date"   sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} align="left" />
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Category</th>
                <th className="px-5 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Description</th>
                <SortTh label="Amount" col="amount" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} align="right" />
                <th className="px-5 py-3 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((tx) => {
                const cat = categoryMap[tx.categoryId];
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3.5 text-gray-500 whitespace-nowrap text-sm">
                      {format(parseISO(tx.date), 'MMM d')}
                    </td>
                    <td className="px-5 py-3.5">
                      {cat ? (
                        <span className="flex items-center gap-2">
                          <CategoryIcon iconName={cat.icon} color={cat.color} size={13} />
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: cat.color + '18', color: cat.color }}
                          >
                            {cat.name}
                          </span>
                        </span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-gray-600">
                      <span className="flex items-center gap-2">
                        {tx.description || <span className="text-gray-300">—</span>}
                        {(tx.isRecurring || !!tx.recurringParentId) && (
                          <span title="Recurring monthly">
                            <RefreshCw size={11} className="text-indigo-400" />
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold whitespace-nowrap tabular-nums">
                      <span className={tx.type === 'income' ? 'text-emerald-600' : 'text-rose-500'}>
                        {tx.type === 'income' ? '+' : '-'}{fmtCurrency(tx.amount)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEditing(tx)}
                          aria-label="Edit transaction"
                          className="p-1.5 rounded-lg text-gray-300 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(tx)}
                          aria-label="Delete transaction"
                          className="p-1.5 rounded-lg text-gray-300 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <Modal title="Add transaction" onClose={() => setShowForm(false)}>
          <TransactionForm onDone={() => setShowForm(false)} />
        </Modal>
      )}

      {editing && (
        <Modal title="Edit transaction" onClose={() => setEditing(null)}>
          <TransactionForm initial={editing} onDone={() => setEditing(null)} />
        </Modal>
      )}

      {deleteTarget !== null && (
        <Modal title="Delete transaction" onClose={() => setDeleteTarget(null)}>
          <p className="text-sm text-gray-600 mb-6">
            Are you sure you want to delete this transaction?
            {deleteTarget.description && (
              <> (<strong>{deleteTarget.description}</strong>)</>
            )}{' '}
            This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteTransaction(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function SortTh({
  label, col, sortKey, sortDir, onSort, align,
}: {
  label: string;
  col: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  align: 'left' | 'right';
}) {
  const active = sortKey === col;
  const Icon = active && sortDir === 'asc' ? ChevronUp : ChevronDown;
  return (
    <th
      className={`px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider cursor-pointer select-none hover:text-gray-600 text-${align}`}
      onClick={() => onSort(col)}
      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <span className={`inline-flex items-center gap-1 ${align === 'right' ? 'flex-row-reverse' : ''}`}>
        {label}
        <Icon size={11} className={active ? 'text-indigo-500' : 'text-gray-300'} />
      </span>
    </th>
  );
}
