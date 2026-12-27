import { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { Category } from '../../types';

interface DataPoint {
  category: Category;
  amount: number;
}

interface Props {
  data: DataPoint[];
  total: number;
  symbol: string;
  onCategoryClick?: (categoryId: string) => void;
}

function DonutTooltip({ active, payload, symbol, clickable }: { active?: boolean; payload?: { payload: DataPoint }[]; symbol: string; clickable: boolean }) {
  if (!active || !payload?.length) return null;
  const { category, amount } = payload[0].payload;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2">
      <p className="text-sm font-medium text-gray-900">{category.name}</p>
      <p className="text-sm text-gray-600">{symbol}{amount.toFixed(2)}</p>
      {clickable && (
        <p className="text-xs text-indigo-500 mt-0.5">Click to filter transactions</p>
      )}
    </div>
  );
}

export function SpendingDonutChart({ data, total, symbol, onCategoryClick }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-gray-400">
        No expenses this month.
      </div>
    );
  }

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={72}
            outerRadius={110}
            paddingAngle={2}
            dataKey="amount"
            style={{ cursor: onCategoryClick ? 'pointer' : 'default' }}
            onClick={onCategoryClick ? (entry: unknown) => onCategoryClick((entry as DataPoint).category.id) : undefined}
            onMouseEnter={(_: unknown, index: number) => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            {data.map(({ category }, i) => (
              <Cell
                key={category.id}
                fill={category.color}
                stroke="transparent"
                opacity={activeIndex === null || activeIndex === i ? 1 : 0.5}
              />
            ))}
          </Pie>
          <Tooltip content={<DonutTooltip symbol={symbol} clickable={!!onCategoryClick} />} />
        </PieChart>
      </ResponsiveContainer>

      {/* Center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <p className="text-xs text-gray-500">Total spend</p>
        <p className="text-xl font-bold text-gray-900">{symbol}{total.toFixed(0)}</p>
      </div>

      {/* Legend */}
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-1 px-2">
        {data.map(({ category, amount }, i) => (
          <li
            key={category.id}
            role={onCategoryClick ? 'button' : undefined}
            tabIndex={onCategoryClick ? 0 : undefined}
            className={`flex items-center gap-1.5 text-xs text-gray-600 transition-opacity ${
              onCategoryClick ? 'cursor-pointer hover:text-gray-900' : ''
            } ${activeIndex !== null && activeIndex !== i ? 'opacity-50' : ''}`}
            onClick={() => onCategoryClick?.(category.id)}
            onKeyDown={(e) => e.key === 'Enter' && onCategoryClick?.(category.id)}
            onMouseEnter={() => setActiveIndex(i)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: category.color }}
            />
            {category.name}
            <span className="text-gray-400">
              {total > 0 ? Math.round((amount / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
