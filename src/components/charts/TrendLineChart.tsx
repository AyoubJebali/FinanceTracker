import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import type { MonthlyTotal } from '../../lib/aggregations';
import { formatMonthLabel } from '../../lib/aggregations';

interface Props {
  data: MonthlyTotal[];
  symbol: string;
}

function CustomTooltip({
  active,
  payload,
  label,
  symbol,
}: {
  active?: boolean;
  payload?: { value: number; name: string }[];
  label?: string;
  symbol: string;
}) {
  if (!active || !payload?.length) return null;
  const income = payload.find((p) => p.name === 'Income')?.value ?? 0;
  const expenses = payload.find((p) => p.name === 'Expenses')?.value ?? 0;
  const net = income - expenses;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2.5 space-y-1">
      <p className="text-xs font-semibold text-gray-500">{label}</p>
      <p className="text-sm text-emerald-600">
        Income: {symbol}{income.toFixed(2)}
      </p>
      <p className="text-sm text-rose-500">
        Expenses: {symbol}{expenses.toFixed(2)}
      </p>
      <p className={`text-sm font-semibold border-t border-gray-100 pt-1 ${net >= 0 ? 'text-indigo-600' : 'text-orange-500'}`}>
        Net: {net >= 0 ? '+' : ''}{symbol}{net.toFixed(2)}
      </p>
    </div>
  );
}

export function TrendLineChart({ data, symbol }: Props) {
  const chartData = data.map((d) => ({
    month: formatMonthLabel(d.month),
    Income: d.income,
    Expenses: d.expenses,
  }));

  const hasAnyData = data.some((d) => d.income > 0 || d.expenses > 0);

  if (!hasAnyData) {
    return (
      <div className="flex items-center justify-center h-56 text-sm text-gray-400">
        No transactions in this period.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={chartData} margin={{ top: 5, right: 24, bottom: 5, left: 10 }}>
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
        <Tooltip content={<CustomTooltip symbol={symbol} />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
        />
        <Line
          type="monotone"
          dataKey="Income"
          stroke="#10b981"
          strokeWidth={2.5}
          dot={{ r: 4, fill: '#10b981', strokeWidth: 0 }}
          activeDot={{ r: 6, strokeWidth: 0 }}
        />
        <Line
          type="monotone"
          dataKey="Expenses"
          stroke="#f43f5e"
          strokeWidth={2.5}
          dot={{ r: 4, fill: '#f43f5e', strokeWidth: 0 }}
          activeDot={{ r: 6, strokeWidth: 0 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
