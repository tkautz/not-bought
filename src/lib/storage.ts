import { SavingsEntry, AppSettings, DEFAULT_SETTINGS, PersonalGoal, CompletedGoal } from './types';

const ENTRIES_KEY = 'save-and-see-entries';
const SETTINGS_KEY = 'notbought-settings';

export function getEntries(): SavingsEntry[] {
  try {
    const raw = localStorage.getItem(ENTRIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addEntry(entry: SavingsEntry): SavingsEntry[] {
  const entries = getEntries();
  entries.unshift(entry);
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  return entries;
}

export function deleteEntry(id: string): SavingsEntry[] {
  const entries = getEntries().filter((e) => e.id !== id);
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  return entries;
}

export function updateEntry(id: string, updates: Partial<Omit<SavingsEntry, 'id' | 'createdAt'>>): SavingsEntry[] {
  const entries = getEntries();
  const index = entries.findIndex((e) => e.id === id);
  if (index !== -1) {
    entries[index] = { ...entries[index], ...updates };
  }
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  return entries;
}

export function clearAllEntries(): void {
  localStorage.removeItem(ENTRIES_KEY);
}

export function getSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function getUniqueNotes(): Array<{ note: string; category?: string; emoji?: string }> {
  const entries = getEntries();
  const noteMap = new Map<string, { category?: string; emoji?: string }>();
  // Most recent entry wins for the category/emoji association
  for (const e of entries) {
    if (e.note) {
      const key = e.note.toLowerCase();
      if (!noteMap.has(key)) {
        noteMap.set(key, { category: e.category, emoji: e.emoji });
      }
    }
  }
  return Array.from(noteMap.entries()).map(([note, data]) => ({
    note: note.charAt(0).toUpperCase() + note.slice(1),
    category: data.category,
    emoji: data.emoji,
  }));
}

export function exportEntriesAsJson(): string {
  return JSON.stringify(getEntries(), null, 2);
}

export function exportEntriesAsCsv(): string {
  const entries = getEntries();
  const headers = ['id', 'amount', 'note', 'category', 'createdAt', 'productName', 'productUrl'];

  const escapeCsv = (value: string | number | undefined): string => {
    if (value === undefined || value === null) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((entry) =>
    headers.map((h) => escapeCsv(entry[h as keyof typeof entry] as string | number | undefined)).join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

const GOAL_KEY = 'notbought-goal';

export function getGoal(): PersonalGoal | null {
  try {
    const raw = localStorage.getItem(GOAL_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveGoal(goal: PersonalGoal): void {
  localStorage.setItem(GOAL_KEY, JSON.stringify(goal));
}

export function clearGoal(): void {
  localStorage.removeItem(GOAL_KEY);
}

const COMPLETED_GOALS_KEY = 'notbought-completed-goals';

export function getCompletedGoals(): CompletedGoal[] {
  try {
    const raw = localStorage.getItem(COMPLETED_GOALS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addCompletedGoal(goal: CompletedGoal): void {
  const goals = getCompletedGoals();
  goals.unshift(goal);
  localStorage.setItem(COMPLETED_GOALS_KEY, JSON.stringify(goals));
}
