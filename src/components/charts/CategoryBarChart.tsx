import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LabelList,
} from 'recharts';
import type { Category, Budget } from '../../types';

interface DataPoint {
  category: Category;
  actual: number;
  budget: number | null;
}

interface Props {
  data: DataPoint[];
  budgets: Budget[];
  month: string;
  symbol: string;
}

function barColor(actual: number, budget: number | null) {
  if (budget === null) return '#94a3b8';
  const pct = actual / budget;
  if (pct >= 1) return '#ef4444';
  if (pct >= 0.8) return '#f97316';
  return '#22c55e';
}

function CustomTooltip({
  active, payload, symbol,
}: {
  active?: boolean;
  payload?: { payload: DataPoint; value: number; name: string }[];
  symbol: string;
}) {
  if (!active || !payload?.length) return null;
  const { category, actual, budget } = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2 min-w-36">
      <p className="text-sm font-medium text-gray-900 mb-1">{category.name}</p>
      <p className="text-xs text-gray-600">Spent: <span className="font-medium">{symbol}{actual.toFixed(2)}</span></p>
      {budget !== null ? (
        <p className="text-xs text-gray-600">Budget: <span className="font-medium">{symbol}{budget.toFixed(2)}</span></p>
      ) : (
        <p className="text-xs text-gray-400">No budget set</p>
      )}
      {budget !== null && budget > 0 && (
        <p className={`text-xs font-medium mt-1 ${actual > budget ? 'text-red-500' : 'text-green-600'}`}>
          {actual > budget
            ? `${symbol}${(actual - budget).toFixed(2)} over`
            : `${symbol}${(budget - actual).toFixed(2)} remaining`}
        </p>
      )}
    </div>
  );
}

export function CategoryBarChart({ data, symbol }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-gray-400">
        No expenses this month.
      </div>
    );
  }

  const chartData = data.map((d) => ({
    ...d,
    name: d.category.name,
  }));

  return (
    <ResponsiveContainer width="100%" height={Math.max(data.length * 48, 160)}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 4, right: 60, left: 80, bottom: 4 }}
        barSize={14}
      >
        <XAxis
          type="number"
          tick={{ fontSize: 11, fill: '#9ca3af' }}
          tickFormatter={(v) => `${symbol}${v}`}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 12, fill: '#374151' }}
          axisLine={false}
          tickLine={false}
          width={76}
        />
        <Tooltip content={<CustomTooltip symbol={symbol} />} cursor={{ fill: '#f3f4f6' }} />

        {/* Budget bar (background) */}
        <Bar dataKey="budget" fill="#e5e7eb" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {chartData.map((entry) => (
            <Cell key={entry.category.id} fill={entry.budget !== null ? '#e5e7eb' : 'transparent'} />
          ))}
        </Bar>

        {/* Actual bar */}
        <Bar dataKey="actual" radius={[0, 4, 4, 0]}>
          {chartData.map((entry) => (
            <Cell key={entry.category.id} fill={barColor(entry.actual, entry.budget)} />
          ))}
          <LabelList
            dataKey="actual"
            position="right"
            formatter={(v) => `${symbol}${Number(v).toFixed(0)}`}
            style={{ fontSize: 11, fill: '#6b7280' }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
