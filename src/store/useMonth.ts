import { create } from 'zustand';
import { format } from 'date-fns';

export const currentMonthKey = () => format(new Date(), 'yyyy-MM');

/** Moves a YYYY-MM key by a number of months. */
export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split('-').map(Number);
  return format(new Date(y, m - 1 + by, 1), 'yyyy-MM');
}

/** 'December 2026' for '2026-12'. */
export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return format(new Date(y, m - 1, 1), 'MMMM yyyy');
}

interface MonthState {
  month: string;
  setMonth: (month: string) => void;
}

/** The month being viewed. Shared, so it stays the same when moving between pages. Not persisted. */
export const useMonth = create<MonthState>()((set) => ({
  month: currentMonthKey(),
  setMonth: (month) => set({ month }),
}));
