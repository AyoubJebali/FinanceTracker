import { useMemo, useState } from 'react';
import { parseISO, format } from 'date-fns';
import { TrendingUp, TrendingDown, Wallet, Plus, AlertTriangle, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { useCurrency } from '../hooks/useCurrency';
import { useApiKey } from '../hooks/useApiKey';
import { buildInsightPrompt, streamInsights } from '../lib/aiInsights';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { TransactionForm } from '../components/ui/TransactionForm';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { SpendingDonutChart } from '../components/charts/SpendingDonutChart';
import { CategoryBarChart } from '../components/charts/CategoryBarChart';
import { CalendarHeatmap } from '../components/charts/CalendarHeatmap';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

type InsightState = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

export function DashboardPage() {
  const { transactions, categories, budgets, goals, currency } = useStore();
  const { symbol, format: fmtCurrency } = useCurrency();
  const { get: getApiKey } = useApiKey();
  const navigate = useNavigate();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [showForm, setShowForm] = useState(false);

  const [insightState, setInsightState] = useState<InsightState>('idle');
  const [insightText, setInsightText]   = useState('');
  const [insightError, setInsightError] = useState('');

  async function handleGetInsights() {
    const apiKey = getApiKey();
    if (!apiKey) {
      setInsightError('Add your Claude API key in Settings to use AI insights.');
      setInsightState('error');
      return;
    }
    setInsightText('');
    setInsightError('');
    setInsightState('loading');
    const { system, user } = buildInsightPrompt(transactions, categories, goals, currency);
    await streamInsights(
      apiKey, system, user,
      (chunk) => { setInsightState('streaming'); setInsightText((t) => t + chunk); },
      () => setInsightState('done'),
      (msg) => { setInsightError(msg); setInsightState('error'); },
    );
  }

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  }
  function nextMonth() {
    const isCurrentMonth = month === now.getMonth() && year === now.getFullYear();
    if (isCurrentMonth) return;
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  }

  const monthTx = useMemo(() =>
    transactions.filter((tx) => {
      const d = parseISO(tx.date);
      return d.getMonth() === month && d.getFullYear() === year;
    }),
    [transactions, month, year]
  );

  const income  = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;

  const spendByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthTx.filter((t) => t.type === 'expense').forEach((t) => {
      map[t.categoryId] = (map[t.categoryId] ?? 0) + t.amount;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([id, amount]) => ({ category: categoryMap[id], amount }))
      .filter((d) => d.category != null);
  }, [monthTx, categoryMap]);

  const budgetVsActual = useMemo(() => {
    const monthBudgets = budgets.filter((b) => b.month === monthKey);
    const budgetMap: Record<string, number> = Object.fromEntries(
      monthBudgets.map((b) => [b.categoryId, b.monthlyLimit])
    );
    const categoryIds = new Set([
      ...spendByCategory.map((d) => d.category.id),
      ...monthBudgets.map((b) => b.categoryId),
    ]);
    return [...categoryIds]
      .map((id) => ({
        category: categoryMap[id],
        actual: spendByCategory.find((d) => d.category.id === id)?.amount ?? 0,
        budget: budgetMap[id] ?? null,
      }))
      .filter((d) => d.category != null)
      .sort((a, b) => b.actual - a.actual);
  }, [spendByCategory, budgets, monthKey, categoryMap]);

  const overspentCategories = useMemo(() =>
    budgetVsActual.filter((d) => d.budget !== null && d.actual > d.budget),
    [budgetVsActual]
  );

  const recentTx = [...monthTx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const isCurrentMonth = month === now.getMonth() && year === now.getFullYear();

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <p className="text-sm font-medium text-gray-400">{getGreeting()}</p>
          <h1 className="text-2xl font-bold text-gray-900 mt-0.5">Financial Overview</h1>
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
          {transactions.length > 0 && (
            <Button
              variant="secondary"
              onClick={handleGetInsights}
              disabled={insightState === 'loading' || insightState === 'streaming'}
            >
              <Sparkles size={15} className="text-indigo-500" /> AI Insights
            </Button>
          )}
          <Button onClick={() => setShowForm(true)}>
            <Plus size={15} /> Add transaction
          </Button>
        </div>
      </div>

      {/* AI Insights card */}
      {insightState !== 'idle' && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-indigo-500 shrink-0" />
              <h2 className="text-sm font-semibold text-gray-800">AI Insights</h2>
            </div>
            <button
              onClick={() => { setInsightState('idle'); setInsightText(''); setInsightError(''); }}
              aria-label="Dismiss insights"
              className="text-gray-300 hover:text-gray-500 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          {insightState === 'loading' && (
            <div className="space-y-2 animate-pulse">
              <div className="h-3 bg-gray-100 rounded w-full" />
              <div className="h-3 bg-gray-100 rounded w-5/6" />
              <div className="h-3 bg-gray-100 rounded w-4/5" />
              <div className="h-3 bg-gray-100 rounded w-full mt-4" />
              <div className="h-3 bg-gray-100 rounded w-3/4" />
            </div>
          )}

          {(insightState === 'streaming' || insightState === 'done') && (
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed border-l-2 border-indigo-200 pl-3">
              {insightText}
              {insightState === 'streaming' && (
                <span className="inline-block w-0.5 h-3.5 bg-indigo-400 ml-0.5 animate-pulse align-middle" />
              )}
            </p>
          )}

          {insightState === 'error' && (
            <div className="flex items-start gap-2 text-rose-600">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <div>
                <p className="text-sm">{insightError}</p>
                <Link to="/settings" className="text-xs text-indigo-500 hover:text-indigo-700 mt-1 inline-block">
                  Manage API key in Settings →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <SummaryCard
          label="Total Income"
          value={income}
          symbol={symbol}
          icon={<TrendingUp size={18} className="text-emerald-600" />}
          color="text-emerald-600"
          bg="bg-emerald-50"
          detail={`${monthTx.filter((t) => t.type === 'income').length} transaction${monthTx.filter((t) => t.type === 'income').length !== 1 ? 's' : ''}`}
        />
        <SummaryCard
          label="Total Expenses"
          value={expense}
          symbol={symbol}
          icon={<TrendingDown size={18} className="text-rose-500" />}
          color="text-rose-500"
          bg="bg-rose-50"
          detail={`${monthTx.filter((t) => t.type === 'expense').length} transaction${monthTx.filter((t) => t.type === 'expense').length !== 1 ? 's' : ''}`}
        />
        <SummaryCard
          label="Net Balance"
          value={net}
          symbol={symbol}
          icon={<Wallet size={18} className={net >= 0 ? 'text-indigo-600' : 'text-orange-500'} />}
          color={net >= 0 ? 'text-indigo-600' : 'text-orange-500'}
          bg={net >= 0 ? 'bg-indigo-50' : 'bg-orange-50'}
          detail={income > 0 ? `${savingsRate}% savings rate` : 'No income recorded'}
        />
      </div>

      {/* Overspend alert */}
      {overspentCategories.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3.5 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={15} className="text-rose-500 shrink-0" />
            <p className="text-sm font-semibold text-rose-700">
              {overspentCategories.length === 1
                ? '1 category is over budget'
                : `${overspentCategories.length} categories are over budget`}
            </p>
          </div>
          <ul className="space-y-1 ml-5">
            {overspentCategories.map(({ category, actual, budget }) => (
              <li key={category.id} className="text-xs text-rose-600 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                {category.name} — {fmtCurrency(actual)} spent of {fmtCurrency(budget!)} limit
                {' '}<span className="font-semibold">(+{fmtCurrency(actual - budget!)} over)</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Row 2: Donut + Top categories */}
      <div className="grid grid-cols-2 gap-5 mb-5">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Spending Breakdown</h2>
          <SpendingDonutChart
            data={spendByCategory}
            total={expense}
            symbol={symbol}
            onCategoryClick={(catId) =>
              navigate(`/transactions?category=${catId}&month=${month}&year=${year}`)
            }
          />
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Top Spending Categories</h2>
          {spendByCategory.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2">
              <Sparkles size={24} className="text-gray-200" />
              <p className="text-sm text-gray-400">No expenses this month.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {spendByCategory.slice(0, 5).map(({ category, amount }, i) => {
                const pct = expense > 0 ? (amount / expense) * 100 : 0;
                return (
                  <li key={category.id}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-xs text-gray-300 w-4 shrink-0 font-medium">{i + 1}</span>
                      <CategoryIcon iconName={category.icon} color={category.color} size={14} />
                      <span className="flex-1 text-sm text-gray-700 font-medium">{category.name}</span>
                      <span className="text-sm font-bold text-gray-900">{fmtCurrency(amount)}</span>
                      <span className="text-xs text-gray-400 w-9 text-right">{Math.round(pct)}%</span>
                    </div>
                    <div className="ml-6 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: category.color }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Daily spending calendar heatmap */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5">
        <CalendarHeatmap
          transactions={transactions}
          categories={categories}
          month={month}
          year={year}
          fmtCurrency={fmtCurrency}
        />
      </div>

      {/* Budget vs Actual bar chart */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-800">Budget vs. Actual</h2>
          {budgets.filter((b) => b.month === monthKey).length === 0 && (
            <Link to="/budgets" className="text-xs text-indigo-500 hover:text-indigo-700 font-medium">
              Set budgets →
            </Link>
          )}
        </div>
        {budgets.filter((b) => b.month === monthKey).length > 0 && (
          <div className="flex items-center gap-5 mb-3">
            {[
              { color: 'bg-gray-200', label: 'Budget limit' },
              { color: 'bg-emerald-500', label: 'Under budget' },
              { color: 'bg-amber-500', label: 'Near limit (80%+)' },
              { color: 'bg-rose-500', label: 'Over budget' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5 text-xs text-gray-500">
                <span className={`w-2.5 h-2.5 rounded-sm ${color} inline-block`} />
                {label}
              </div>
            ))}
          </div>
        )}
        <CategoryBarChart data={budgetVsActual} budgets={budgets} month={monthKey} symbol={symbol} />
      </div>

      {/* Recent transactions */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-800">Recent Transactions</h2>
          {recentTx.length > 0 && (
            <Link to="/transactions" className="text-xs text-indigo-500 hover:text-indigo-700 font-medium">
              View all →
            </Link>
          )}
        </div>
        {recentTx.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="w-10 h-10 bg-gray-50 rounded-2xl flex items-center justify-center mb-3">
              <Plus size={18} className="text-gray-300" />
            </div>
            <p className="text-sm text-gray-400 mb-3">Nothing logged yet this month.</p>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(true)}>
              <Plus size={14} /> Add a transaction
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-gray-50">
            {recentTx.map((tx) => {
              const cat = categoryMap[tx.categoryId];
              return (
                <li key={tx.id} className="flex items-center gap-3 py-3">
                  {cat && (
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: cat.color + '18' }}
                    >
                      <CategoryIcon iconName={cat.icon} color={cat.color} size={15} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">
                      {tx.description || cat?.name || 'Transaction'}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {format(parseISO(tx.date), 'MMM d, yyyy')}
                      {cat && <> · <span style={{ color: cat.color }}>{cat.name}</span></>}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold shrink-0 tabular-nums ${
                      tx.type === 'income' ? 'text-emerald-600' : 'text-rose-500'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}{fmtCurrency(tx.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {showForm && (
        <Modal title="Add transaction" onClose={() => setShowForm(false)}>
          <TransactionForm onDone={() => setShowForm(false)} />
        </Modal>
      )}
    </div>
  );
}

function SummaryCard({
  label, value, symbol, icon, color, bg, detail,
}: {
  label: string;
  value: number;
  symbol: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
  detail?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-start justify-between mb-4">
        <div className={`${bg} p-2.5 rounded-xl`}>{icon}</div>
      </div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${color}`}>
        {value < 0 ? '-' : ''}{symbol}{Math.abs(value).toFixed(2)}
      </p>
      {detail && <p className="text-xs text-gray-400 mt-1.5">{detail}</p>}
    </div>
  );
}
