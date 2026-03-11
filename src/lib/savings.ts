import { SavingsEntry } from './types';
import { isAfter, subDays, startOfDay, format } from 'date-fns';

export function totalSaved(entries: SavingsEntry[]): number {
  return entries.reduce((sum, e) => sum + e.amount, 0);
}

export function savedSince(entries: SavingsEntry[], days: number): number {
  const cutoff = subDays(new Date(), days);
  return entries
    .filter((e) => isAfter(new Date(e.createdAt), cutoff))
    .reduce((sum, e) => sum + e.amount, 0);
}

export function savedToday(entries: SavingsEntry[]): number {
  const todayStart = startOfDay(new Date());
  return entries
    .filter((e) => isAfter(new Date(e.createdAt), todayStart) || new Date(e.createdAt).getTime() === todayStart.getTime())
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

export interface ProjectionResult {
  monthlyRate: number;
  projections: Array<{
    years: number;
    withReturn: number;
    withoutReturn: number;
    inflationAdjusted: number;
  }>;
}

export function projection(
  entries: SavingsEntry[],
  annualReturn: number = 0.07,
  inflationRate: number = 0.03,
  years: number[] = [1, 5, 10]
): ProjectionResult {
  const last30 = savedSince(entries, 30);
  const monthlyRate = last30;
  const r = annualReturn / 12;

  const project = (months: number) => {
    if (r === 0) return monthlyRate * months;
    return monthlyRate * ((Math.pow(1 + r, months) - 1) / r);
  };

  return {
    monthlyRate,
    projections: years.map((y) => {
      const months = y * 12;
      const withReturn = project(months);
      const withoutReturn = monthlyRate * months;
      const inflationAdjusted = withReturn / Math.pow(1 + inflationRate, y);
      return { years: y, withReturn, withoutReturn, inflationAdjusted };
    }),
  };
}

export interface TimeSeriesPoint {
  month: number;
  label: string;
  saved: number;
  invested: number;
}

export function projectionTimeSeries(
  monthlyRate: number,
  annualReturn: number,
  totalMonths: number
): TimeSeriesPoint[] {
  const r = annualReturn / 12;
  const points: TimeSeriesPoint[] = [];

  for (let m = 0; m <= totalMonths; m++) {
    const saved = monthlyRate * m;
    let invested: number;
    if (r === 0) {
      invested = saved;
    } else {
      invested = monthlyRate * ((Math.pow(1 + r, m) - 1) / r);
    }

    let label: string;
    if (m % 12 === 0) {
      label = m === 0 ? 'Now' : `${m / 12}y`;
    } else {
      label = `${m}m`;
    }

    points.push({ month: m, label, saved, invested });
  }

  return points;
}

export interface LumpSumResult {
  principal: number;
  projections: Array<{
    years: number;
    futureValue: number;
    gain: number;
  }>;
}

export function lumpSumGrowth(
  entries: SavingsEntry[],
  annualReturn: number = 0.07,
  years: number[] = [1, 5, 10]
): LumpSumResult {
  const principal = totalSaved(entries);
  return {
    principal,
    projections: years.map((y) => {
      const futureValue = principal * Math.pow(1 + annualReturn, y);
      return { years: y, futureValue, gain: futureValue - principal };
    }),
  };
}

export function totalWorkHoursSaved(entries: SavingsEntry[], hourlyWage: number): number {
  if (!hourlyWage || hourlyWage <= 0) return 0;
  return totalSaved(entries) / hourlyWage;
}

export function workHoursSavedSince(entries: SavingsEntry[], days: number, hourlyWage: number): number {
  if (!hourlyWage || hourlyWage <= 0) return 0;
  return savedSince(entries, days) / hourlyWage;
}

export function formatWorkHours(hours: number): string {
  if (hours < 1) {
    const mins = Math.round(hours * 60);
    return mins <= 0 ? '0 min' : `${mins} min`;
  }
  return `${hours.toFixed(1)} hrs`;
}

export function milestoneMessage(total: number): string | null {
  const milestones = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
  const reached = milestones.filter((m) => total >= m);
  if (reached.length === 0) return null;
  const latest = reached[reached.length - 1];
  return `You've saved over $${latest.toLocaleString()}!`;
}
