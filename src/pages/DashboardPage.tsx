import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { AlertTriangle, ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { monthLabel, shiftMonth, useMonth } from '../store/useMonth';
import { useCurrency } from '../hooks/useCurrency';
import { getPace, getSmallPurchases, isCounted, isFixed, sumAmounts, SMALL_PURCHASE } from '../lib/spending';
import type { Transaction } from '../types';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { MonthPicker } from '../components/ui/MonthPicker';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { TransactionForm } from '../components/ui/TransactionForm';
import { PaceChart } from '../components/home/PaceChart';
import { ImportButton } from '../components/transactions/ImportButton';
import { TransactionRow } from '../components/transactions/TransactionRow';

const card = 'bg-white rounded-2xl border border-gray-100 shadow-sm mb-5';
const heading = 'text-sm font-semibold text-gray-900';
const shortMonth = (key: string) => monthLabel(key).split(' ')[0];

export function DashboardPage() {
  const { transactions, categories, budgets } = useStore();
  const { format: fmt, formatInt } = useCurrency();
  const month = useMonth((s) => s.month);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const monthTx = useMemo(
    () => transactions.filter((tx) => tx.date.startsWith(`${month}-`)).sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, month]
  );
  // Deleted categories are grouped together
  const known = useMemo(
    () => transactions.map((t) => (categoryMap.has(t.categoryId) ? t : { ...t, categoryId: '' })),
    [transactions, categoryMap]
  );
  const pace = useMemo(() => getPace(known, month, today), [known, month, today]);
  const small = useMemo(() => getSmallPurchases(known, month), [known, month]);

  const counted = monthTx.filter(isCounted);
  const expenses = counted.filter((t) => t.type === 'expense');
  const income = sumAmounts(counted.filter((t) => t.type === 'income'));
  const spent = sumAmounts(expenses);
  const fixed = sumAmounts(expenses.filter(isFixed));

  const overLimit = budgets
    .filter((b) => b.month === month && categoryMap.has(b.categoryId))
    .map((b) => ({ ...b, amount: sumAmounts(expenses.filter((t) => t.categoryId === b.categoryId)) }))
    .filter((b) => b.amount > b.monthlyLimit);

  const beforeLabel = pace.basedOn.length > 1 ? 'Your usual' : pace.basedOn[0] ? shortMonth(pace.basedOn[0]) : '';
  const wholeMonth = pace.asOf === pace.days;
  const same = Math.abs(pace.diff) < 1;
  const biggest = Math.max(...pace.changes.map((c) => Math.max(c.amount, c.before)), 1);

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="sr-only">Home</h1>
        <MonthPicker />
        <Button onClick={() => setAdding(true)}><Plus size={16} /> Add</Button>
      </div>

      {monthTx.length === 0 ? (
        <div className={`${card} px-6 py-14 text-center`}>
          <p className="text-base font-semibold text-gray-900 mb-1">Nothing here yet</p>
          <p className="text-sm text-gray-500 mb-6">Add a transaction, or import a statement file.</p>
          <div className="flex justify-center gap-3">
            <ImportButton />
            <Button onClick={() => setAdding(true)}><Plus size={16} /> Add transaction</Button>
          </div>
        </div>
      ) : (
        <>
          {overLimit.length > 0 && (
            <Link to="/budgets" className="flex gap-3 bg-rose-50 border border-rose-200 rounded-2xl px-5 py-3.5 mb-5 text-sm text-rose-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                {overLimit.map((b) => (
                  <span key={b.id} className="block">
                    <strong>{categoryMap.get(b.categoryId)?.name}</strong> is {fmt(b.amount - b.monthlyLimit)} over your limit
                  </span>
                ))}
              </span>
            </Link>
          )}

          <section className={`${card} p-5`}>
            <h2 className="text-sm text-gray-500">Flexible spending{!wholeMonth && `, up to ${shortMonth(month)} ${pace.asOf}`}</h2>
            <p className="text-3xl font-bold text-gray-900 tabular-nums mt-1">{fmt(pace.spent)}</p>
            {pace.before ? (
              <p className={`flex items-center gap-1.5 text-sm font-medium mt-1 mb-5 ${same ? 'text-gray-600' : pace.diff > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                {!same && (pace.diff > 0 ? <ArrowUp size={15} /> : <ArrowDown size={15} />)}
                {same ? 'About the same as' : `${fmt(Math.abs(pace.diff))} ${pace.diff > 0 ? 'more' : 'less'} than`}{' '}
                {pace.basedOn.length > 1 ? 'usual' : beforeLabel}{!wholeMonth && ' by this day'}
              </p>
            ) : (
              <p className="text-sm text-gray-500 mt-1 mb-5">Add {shortMonth(shiftMonth(month, -1))} to see if this is more than usual.</p>
            )}
            <PaceChart pace={pace} currentLabel={shortMonth(month)} beforeLabel={beforeLabel} />
          </section>

          {pace.changes.length > 0 && (
            <section className={`${card} py-4`}>
              <div className="px-5 mb-2">
                <h2 className={heading}>{pace.before ? 'What changed' : 'Where it went'}</h2>
                {pace.before && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Compared with {pace.basedOn.length > 1 ? 'your last 3 months' : beforeLabel}{!wholeMonth && ', same day'}. The dark mark is where you were then.
                  </p>
                )}
              </div>
              <ul>
                {pace.changes.map(({ categoryId, amount, before, diff }) => {
                  const category = categoryMap.get(categoryId);
                  return (
                    <li key={categoryId}>
                      <Link to={`/transactions?category=${categoryId || 'none'}`} className="block px-5 py-2.5 hover:bg-slate-50 transition-colors">
                        <span className="flex items-center gap-2 text-sm mb-1.5">
                          <CategoryIcon iconName={category?.icon ?? 'MoreHorizontal'} color={category?.color ?? '#94a3b8'} size={15} />
                          <span className="flex-1 min-w-0 truncate text-gray-700">{category?.name ?? 'Uncategorized'}</span>
                          <span className="font-semibold text-gray-900 tabular-nums">{fmt(amount)}</span>
                          {pace.before && (
                            <span className={`w-20 text-right text-xs font-medium tabular-nums ${Math.abs(diff) < 1 ? 'text-gray-500' : diff > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                              {Math.abs(diff) < 1 ? 'same' : `${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))}`}
                            </span>
                          )}
                        </span>
                        <span className="relative block h-1.5 bg-gray-100 rounded-full">
                          <span className="block h-full rounded-full" style={{ width: `${(amount / biggest) * 100}%`, backgroundColor: category?.color ?? '#94a3b8' }} />
                          {before > 0 && (
                            <span className="absolute -top-1 h-3.5 w-0.5 bg-slate-700 rounded-full" style={{ left: `min(${(before / biggest) * 100}%, calc(100% - 2px))` }} />
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {(small.count > 1 || small.shops.length > 0) && (
            <section className={`${card} py-4`}>
              <div className="px-5 mb-2">
                <h2 className={heading}>Small purchases add up</h2>
                {small.count > 1 && (
                  <p className="text-sm text-gray-600 mt-0.5">
                    {small.count} purchases under {formatInt(SMALL_PURCHASE)} came to <strong className="text-gray-900">{fmt(small.total)}</strong>.
                  </p>
                )}
              </div>
              <ul>
                {small.shops.slice(0, 5).map((shop) => (
                  <li key={shop.name}>
                    <Link to={`/transactions?q=${encodeURIComponent(shop.name)}`} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-slate-50 transition-colors">
                      <span className="flex-1 min-w-0">
                        <span className="block text-gray-700 truncate">{shop.name}</span>
                        <span className="block text-xs text-gray-500 tabular-nums">{shop.visits} times, about {fmt(shop.total / shop.visits)} each</span>
                      </span>
                      <span className="font-semibold text-gray-900 tabular-nums">{fmt(shop.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={`${card} p-5`}>
            <h2 className={`${heading} mb-3`}>Whole month</h2>
            <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm tabular-nums">
              <dt className="text-gray-600">Money in</dt><dd className="text-right font-medium text-emerald-700">{fmt(income)}</dd>
              <dt><Link to="/transactions?category=recurring" className="text-indigo-600 hover:text-indigo-800">Fixed costs</Link></dt><dd className="text-right font-medium text-gray-900">{fmt(fixed)}</dd>
              <dt className="text-gray-600">Flexible spending</dt><dd className="text-right font-medium text-gray-900">{fmt(spent - fixed)}</dd>
              <dt className="font-semibold text-gray-900 border-t border-gray-100 pt-2">{income >= spent ? 'Left over' : 'Overspent'}</dt>
              <dd className={`text-right font-semibold border-t border-gray-100 pt-2 ${income >= spent ? 'text-gray-900' : 'text-rose-700'}`}>{fmt(Math.abs(income - spent))}</dd>
            </dl>
            <p className="text-xs text-gray-500 mt-3">Fixed costs are rent, utilities, bills and anything that repeats. Transfers and savings aren't counted.</p>
          </section>

          <section className={`${card} overflow-hidden`}>
            <div className="flex items-center justify-between px-5 pt-4 pb-1">
              <h2 className={heading}>Latest</h2>
              <Link to="/transactions" className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">See all {monthTx.length}</Link>
            </div>
            {monthTx.slice(0, 5).map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                category={categoryMap.get(tx.categoryId)}
                detail={format(parseISO(tx.date), 'MMM d')}
                onClick={() => setEditing(tx)}
              />
            ))}
          </section>
        </>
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
