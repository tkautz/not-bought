import { SavingsEntry } from './types';
import { addEntry } from './storage';

const RECURRING_KEY = 'notbought-recurring';
const RECURRING_LAST_RUN_KEY = 'notbought-recurring-last-run';

export interface RecurringItem {
  id: string;
  name: string;
  amount: number;
  category?: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  createdAt: string;
}

export function getRecurringItems(): RecurringItem[] {
  try {
    const raw = localStorage.getItem(RECURRING_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addRecurringItem(item: RecurringItem): RecurringItem[] {
  const items = getRecurringItems();
  items.push(item);
  localStorage.setItem(RECURRING_KEY, JSON.stringify(items));
  return items;
}

export function deleteRecurringItem(id: string): RecurringItem[] {
  const items = getRecurringItems().filter((i) => i.id !== id);
  localStorage.setItem(RECURRING_KEY, JSON.stringify(items));
  return items;
}

function getLastRunDate(): string | null {
  return localStorage.getItem(RECURRING_LAST_RUN_KEY);
}

function setLastRunDate(date: string): void {
  localStorage.setItem(RECURRING_LAST_RUN_KEY, date);
}

export function processRecurringItems(): SavingsEntry[] {
  const items = getRecurringItems();
  if (items.length === 0) return [];

  const today = new Date().toISOString().slice(0, 10);
  const lastRun = getLastRunDate();

  if (lastRun === today) return [];

  const newEntries: SavingsEntry[] = [];

  for (const item of items) {
    const shouldAdd = shouldCreateEntry(item, lastRun, today);
    if (shouldAdd) {
      const entry: SavingsEntry = {
        id: crypto.randomUUID(),
        amount: item.amount,
        note: `${item.name} (recurring)`,
        category: item.category || 'Subscriptions',
        createdAt: new Date().toISOString(),
      };
      addEntry(entry);
      newEntries.push(entry);
    }
  }

  setLastRunDate(today);
  return newEntries;
}

function shouldCreateEntry(item: RecurringItem, lastRun: string | null, today: string): boolean {
  if (!lastRun) return true;

  const lastDate = new Date(lastRun);
  const todayDate = new Date(today);
  const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (86400000));

  switch (item.frequency) {
    case 'daily':
      return diffDays >= 1;
    case 'weekly':
      return diffDays >= 7;
    case 'monthly':
      return diffDays >= 28;
    default:
      return false;
  }
}
