import { SavingsEntry } from './types';
import { startOfWeek, endOfWeek, subWeeks, isWithinInterval } from 'date-fns';

export interface WeeklyRecapData {
  totalSaved: number;
  itemCount: number;
  biggestWin: SavingsEntry | null;
  categories: Record<string, number>;
}

export function getLastWeekRecap(entries: SavingsEntry[]): WeeklyRecapData | null {
  const now = new Date();
  const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
  const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });

  const lastWeekEntries = entries.filter((e) =>
    isWithinInterval(new Date(e.createdAt), { start: lastWeekStart, end: lastWeekEnd })
  );

  if (lastWeekEntries.length === 0) return null;

  const totalSaved = lastWeekEntries.reduce((sum, e) => sum + e.amount, 0);
  const biggestWin = lastWeekEntries.reduce((max, e) => (e.amount > max.amount ? e : max), lastWeekEntries[0]);
  const categories: Record<string, number> = {};
  for (const e of lastWeekEntries) {
    const cat = e.category || 'Other';
    categories[cat] = (categories[cat] || 0) + e.amount;
  }

  return {
    totalSaved,
    itemCount: lastWeekEntries.length,
    biggestWin,
    categories,
  };
}

const RECAP_DISMISSED_KEY = 'notbought-recap-dismissed';

export function isRecapDismissed(): boolean {
  try {
    const raw = localStorage.getItem(RECAP_DISMISSED_KEY);
    if (!raw) return false;
    // Dismiss lasts for 7 days
    const dismissed = new Date(raw);
    const weekAgo = subWeeks(new Date(), 1);
    return dismissed > weekAgo;
  } catch {
    return false;
  }
}

export function dismissRecap(): void {
  localStorage.setItem(RECAP_DISMISSED_KEY, new Date().toISOString());
}
