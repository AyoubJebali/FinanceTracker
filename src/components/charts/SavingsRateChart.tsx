import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import type { MonthlyTotal } from '../../lib/aggregations';
import { formatMonthLabel } from '../../lib/aggregations';

interface Props {
  data: MonthlyTotal[];
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const rate = payload[0].value;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-semibold text-gray-500 mb-1">{label}</p>
      <p
        className={`text-sm font-medium ${
          rate >= 20 ? 'text-indigo-600' : rate >= 0 ? 'text-amber-500' : 'text-rose-500'
        }`}
      >
        {rate}% savings rate
      </p>
      {rate < 20 && rate >= 0 && (
        <p className="text-xs text-gray-400 mt-0.5">Below 20% target</p>
      )}
      {rate < 0 && (
        <p className="text-xs text-rose-400 mt-0.5">Spending exceeded income</p>
      )}
    </div>
  );
}

export function SavingsRateChart({ data }: Props) {
  const chartData = data.map((d) => ({
    month: formatMonthLabel(d.month),
    rate: d.savingsRate,
  }));

  const hasAnyData = data.some((d) => d.income > 0 || d.expenses > 0);

  if (!hasAnyData) return null;

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={chartData} margin={{ top: 5, right: 24, bottom: 5, left: 10 }}>
        <defs>
          <linearGradient id="rateGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
          </linearGradient>
        </defs>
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
          tickFormatter={(v: number) => `${v}%`}
          domain={[
            (dataMin: number) => Math.min(dataMin, 0),
            (dataMax: number) => Math.max(dataMax, 25),
          ]}
          width={45}
        />
        <Tooltip content={<CustomTooltip />} />
        <ReferenceLine
          y={20}
          stroke="#6366f1"
          strokeDasharray="5 4"
          strokeOpacity={0.45}
          label={{
            value: '20% target',
            position: 'insideTopRight',
            fill: '#6366f1',
            fontSize: 11,
          }}
        />
        <Area
          type="monotone"
          dataKey="rate"
          stroke="#6366f1"
          strokeWidth={2.5}
          fill="url(#rateGradient)"
          dot={{ r: 4, fill: '#6366f1', strokeWidth: 0 }}
          activeDot={{ r: 6, strokeWidth: 0 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
