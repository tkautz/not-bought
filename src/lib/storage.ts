import { SavingsEntry } from './types';

const STORAGE_KEY = 'save-and-see-entries';

export function getEntries(): SavingsEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addEntry(entry: SavingsEntry): SavingsEntry[] {
  const entries = getEntries();
  entries.unshift(entry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  return entries;
}

export function deleteEntry(id: string): SavingsEntry[] {
  const entries = getEntries().filter((e) => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  return entries;
}
