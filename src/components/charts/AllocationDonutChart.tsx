import { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { AllocationItem } from '../../lib/financialAdviser';

interface TooltipPayload {
  payload: AllocationItem;
}

function AllocationTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
}) {
  if (!active || !payload?.length) return null;
  const { label, percentage } = payload[0].payload;
  return (
    <div className="bg-slate-700 border border-slate-600 rounded-lg shadow-lg px-3 py-2">
      <p className="text-sm font-medium text-white">{label}</p>
      <p className="text-sm text-slate-300">{percentage}%</p>
    </div>
  );
}

interface Props {
  data: AllocationItem[];
}

export function AllocationDonutChart({ data }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-sm text-slate-500">
        Allocation chart appears after advice loads.
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide text-center mb-2">
        Suggested Allocation
      </p>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={54}
            outerRadius={82}
            paddingAngle={2}
            dataKey="percentage"
            onMouseEnter={(_: unknown, index: number) => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            {data.map(({ color, label }, i) => (
              <Cell
                key={label}
                fill={color}
                stroke="transparent"
                opacity={activeIndex === null || activeIndex === i ? 1 : 0.45}
              />
            ))}
          </Pie>
          <Tooltip content={<AllocationTooltip />} />
        </PieChart>
      </ResponsiveContainer>

      <ul className="flex flex-col gap-1.5 mt-1 px-1">
        {data.map(({ label, percentage, color }, i) => (
          <li
            key={label}
            className={`flex items-center gap-2 text-xs transition-opacity ${
              activeIndex !== null && activeIndex !== i ? 'opacity-40' : ''
            }`}
            onMouseEnter={() => setActiveIndex(i)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="text-slate-300 min-w-0 truncate">{label}</span>
            <span className="text-slate-500 ml-auto shrink-0">{percentage}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
