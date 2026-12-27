import { useMemo, useState } from 'react';
import { BarChart2 } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useStore } from '../store/useStore';
import { useCurrency } from '../hooks/useCurrency';
import {
  getMonthlyTotals,
  getCategoryMonthlyTotals,
  getLastNMonths,
  formatMonthLabel,
} from '../lib/aggregations';
import { TrendLineChart } from '../components/charts/TrendLineChart';
import { SavingsRateChart } from '../components/charts/SavingsRateChart';

const RANGES = [3, 6, 12] as const;
type Range = (typeof RANGES)[number];

export function TrendsPage() {
  const { transactions, categories } = useStore();
  const { symbol, format: fmtCurrency } = useCurrency();
  const [range, setRange] = useState<Range>(6);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');

  const rangeMonths = useMemo(() => getLastNMonths(range), [range]);

  const monthlyTotals = useMemo(() => getMonthlyTotals(transactions), [transactions]);

  const paddedTotals = useMemo(
    () =>
      rangeMonths.map((m) => {
        const found = monthlyTotals.find((d) => d.month === m);
        return found ?? { month: m, income: 0, expenses: 0, savingsRate: 0 };
      }),
    [rangeMonths, monthlyTotals]
  );

  const avgIncome = useMemo(() => {
    const months = paddedTotals.filter((d) => d.income > 0);
    return months.length ? months.reduce((s, d) => s + d.income, 0) / months.length : 0;
  }, [paddedTotals]);

  const avgExpenses = useMemo(() => {
    const months = paddedTotals.filter((d) => d.expenses > 0);
    return months.length ? months.reduce((s, d) => s + d.expenses, 0) / months.length : 0;
  }, [paddedTotals]);

  const avgSavingsRate = useMemo(() => {
    const months = paddedTotals.filter((d) => d.income > 0);
    return months.length
      ? Math.round(months.reduce((s, d) => s + d.savingsRate, 0) / months.length)
      : 0;
  }, [paddedTotals]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.id !== 'cat-income'),
    [categories]
  );

  // Clear the selection if its category was deleted. Done during render, not in an effect.
  if (selectedCategoryId && !categories.some((c) => c.id === selectedCategoryId)) {
    setSelectedCategoryId('');
  }

  const selectedCategory = categories.find((c) => c.id === selectedCategoryId);

  const categoryTrend = useMemo(() => {
    if (!selectedCategoryId) return [];
    const raw = getCategoryMonthlyTotals(transactions, selectedCategoryId);
    return rangeMonths.map((m) => ({
      month: formatMonthLabel(m),
      amount: raw.find((d) => d.month === m)?.amount ?? 0,
    }));
  }, [transactions, selectedCategoryId, rangeMonths]);

  const hasData = transactions.length > 0;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Spending Trends</h1>
          <p className="text-sm text-gray-400 mt-0.5">Month-over-month analysis of your finances</p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl shadow-sm p-1">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                range === r
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
              }`}
            >
              {r}M
            </button>
          ))}
        </div>
      </div>

      {!hasData ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center mb-4">
            <BarChart2 size={24} className="text-gray-300" />
          </div>
          <p className="text-sm font-medium text-gray-500">No data yet</p>
          <p className="text-xs text-gray-400 mt-1">
            Add some transactions to see your trends here.
          </p>
        </div>
      ) : (
        <>
          {/* Summary strip */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <StatCard
              label={`Avg Monthly Income (${range}M)`}
              value={fmtCurrency(avgIncome)}
              valueColor="text-emerald-600"
            />
            <StatCard
              label={`Avg Monthly Expenses (${range}M)`}
              value={fmtCurrency(avgExpenses)}
              valueColor="text-rose-500"
            />
            <StatCard
              label={`Avg Savings Rate (${range}M)`}
              value={`${avgSavingsRate}%`}
              valueColor={avgSavingsRate >= 20 ? 'text-indigo-600' : 'text-amber-500'}
            />
          </div>

          {/* Income vs Expenses */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5">
            <h2 className="text-sm font-semibold text-gray-800 mb-4">Income vs. Expenses</h2>
            <TrendLineChart data={paddedTotals} symbol={symbol} />
          </div>

          {/* Savings Rate */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-800">Savings Rate</h2>
              <span className="text-xs text-gray-400">
                20% is generally considered healthy
              </span>
            </div>
            <SavingsRateChart data={paddedTotals} />
          </div>

          {/* Category Trend */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-800">Category Trend</h2>
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300 cursor-pointer"
              >
                <option value="">Select a category…</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!selectedCategoryId ? (
              <div className="flex items-center justify-center h-40 text-sm text-gray-400">
                Select a category above to see its monthly spending.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={categoryTrend}
                  margin={{ top: 5, right: 24, bottom: 5, left: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      `${symbol}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`
                    }
                    width={58}
                  />
                  <Tooltip
                    formatter={(v) => [
                      `${symbol}${Number(v ?? 0).toFixed(2)}`,
                      selectedCategory?.name ?? 'Amount',
                    ]}
                    labelStyle={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      fontSize: 13,
                    }}
                  />
                  <Bar
                    dataKey="amount"
                    fill={selectedCategory?.color ?? '#6366f1'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${valueColor}`}>{value}</p>
    </div>
  );
}
