import { ChevronLeft, ChevronRight } from 'lucide-react';
import { currentMonthKey, monthLabel, shiftMonth, useMonth } from '../../store/useMonth';

export function MonthPicker() {
  const { month, setMonth } = useMonth();
  const atCurrent = month >= currentMonthKey();
  const btn =
    'p-2 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed';

  return (
    <div className="flex items-center bg-white border border-gray-200 rounded-xl shadow-sm">
      <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month" className={btn}>
        <ChevronLeft size={16} />
      </button>
      <span className="text-sm font-medium text-gray-700 px-1 min-w-32 text-center">{monthLabel(month)}</span>
      <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={atCurrent} aria-label="Next month" className={btn}>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
