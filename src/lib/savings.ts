import { SavingsEntry } from './types';
import { isAfter, subDays, startOfDay, differenceInCalendarDays, format } from 'date-fns';

export function totalSaved(entries: SavingsEntry[]): number {
  return entries.reduce((sum, e) => sum + e.amount, 0);
}

export function savedSince(entries: SavingsEntry[], days: number): number {
  const cutoff = subDays(new Date(), days);
  return entries
    .filter((e) => isAfter(new Date(e.createdAt), cutoff))
    .reduce((sum, e) => sum + e.amount, 0);
}

export function currentStreak(entries: SavingsEntry[]): number {
  if (entries.length === 0) return 0;
  const today = startOfDay(new Date());
  const uniqueDays = new Set(
    entries.map((e) => startOfDay(new Date(e.createdAt)).toISOString())
  );
  let streak = 0;
  let day = today;
  // Allow today or yesterday as starting point
  if (!uniqueDays.has(day.toISOString())) {
    day = subDays(day, 1);
    if (!uniqueDays.has(day.toISOString())) return 0;
  }
  while (uniqueDays.has(day.toISOString())) {
    streak++;
    day = subDays(day, 1);
  }
  return streak;
}

export function dailyTotals(entries: SavingsEntry[], days: number = 30) {
  const result: { date: string; amount: number }[] = [];
  const today = startOfDay(new Date());
  const map = new Map<string, number>();
  entries.forEach((e) => {
    const key = format(new Date(e.createdAt), 'yyyy-MM-dd');
    map.set(key, (map.get(key) || 0) + e.amount);
  });
  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(today, i);
    const key = format(d, 'yyyy-MM-dd');
    result.push({ date: format(d, 'MMM d'), amount: map.get(key) || 0 });
  }
  return result;
}

export function projection(
  entries: SavingsEntry[],
  annualReturn: number = 0.05
) {
  const last30 = savedSince(entries, 30);
  const monthlyRate = last30; // monthly saving rate based on last 30 days
  const r = annualReturn / 12;

  const project = (months: number) => {
    if (r === 0) return monthlyRate * months;
    // Future value of annuity
    return monthlyRate * ((Math.pow(1 + r, months) - 1) / r);
  };

  return {
    monthlyRate,
    oneYear: project(12),
    fiveYear: project(60),
    oneYearNoReturn: monthlyRate * 12,
    fiveYearNoReturn: monthlyRate * 60,
  };
}

export function milestoneMessage(total: number): string | null {
  const milestones = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
  const reached = milestones.filter((m) => total >= m);
  if (reached.length === 0) return null;
  const latest = reached[reached.length - 1];
  return `🎉 You've saved over $${latest.toLocaleString()}!`;
}
