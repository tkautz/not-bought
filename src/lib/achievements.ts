import { SavingsEntry } from './types';
import { totalSaved, currentStreak } from './savings';

const ACHIEVEMENTS_KEY = 'notbought-achievements';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: string;
}

const ACHIEVEMENT_DEFS: Omit<Achievement, 'unlockedAt'>[] = [
  { id: 'first-save', title: 'First Step', description: 'Logged your first non-purchase', icon: '🌱' },
  { id: 'five-saves', title: 'Getting Started', description: 'Logged 5 non-purchases', icon: '🎯' },
  { id: 'ten-saves', title: 'Habit Forming', description: 'Logged 10 non-purchases', icon: '💪' },
  { id: 'twentyfive-saves', title: 'Quarter Century', description: 'Logged 25 non-purchases', icon: '🏅' },
  { id: 'fifty-saves', title: 'Half Century', description: 'Logged 50 non-purchases', icon: '🏆' },
  { id: 'hundred-saves', title: 'Centurion', description: 'Logged 100 non-purchases', icon: '👑' },
  { id: 'streak-3', title: 'Three-peat', description: '3-day savings streak', icon: '🔥' },
  { id: 'streak-7', title: 'Week Warrior', description: '7-day savings streak', icon: '⚡' },
  { id: 'streak-14', title: 'Fortnight Focus', description: '14-day savings streak', icon: '🌟' },
  { id: 'streak-30', title: 'Monthly Master', description: '30-day savings streak', icon: '💎' },
  { id: 'saved-100', title: 'Triple Digits', description: 'Saved over $100 total', icon: '💵' },
  { id: 'saved-500', title: 'High Roller', description: 'Saved over $500 total', icon: '💰' },
  { id: 'saved-1000', title: 'Grand Saver', description: 'Saved over $1,000 total', icon: '🎉' },
  { id: 'saved-5000', title: 'Major League', description: 'Saved over $5,000 total', icon: '🚀' },
  { id: 'saved-10000', title: 'Legendary', description: 'Saved over $10,000 total', icon: '✨' },
];

function getUnlocked(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveUnlocked(unlocked: Record<string, string>): void {
  localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(unlocked));
}

export function getAllAchievements(entries: SavingsEntry[]): Achievement[] {
  const unlocked = getUnlocked();
  return ACHIEVEMENT_DEFS.map((def) => ({
    ...def,
    unlockedAt: unlocked[def.id],
  }));
}

export function checkNewAchievements(entries: SavingsEntry[]): Achievement[] {
  const unlocked = getUnlocked();
  const total = totalSaved(entries);
  const streak = currentStreak(entries);
  const count = entries.length;
  const newlyUnlocked: Achievement[] = [];

  const checks: [string, boolean][] = [
    ['first-save', count >= 1],
    ['five-saves', count >= 5],
    ['ten-saves', count >= 10],
    ['twentyfive-saves', count >= 25],
    ['fifty-saves', count >= 50],
    ['hundred-saves', count >= 100],
    ['streak-3', streak >= 3],
    ['streak-7', streak >= 7],
    ['streak-14', streak >= 14],
    ['streak-30', streak >= 30],
    ['saved-100', total >= 100],
    ['saved-500', total >= 500],
    ['saved-1000', total >= 1000],
    ['saved-5000', total >= 5000],
    ['saved-10000', total >= 10000],
  ];

  for (const [id, condition] of checks) {
    if (condition && !unlocked[id]) {
      unlocked[id] = new Date().toISOString();
      const def = ACHIEVEMENT_DEFS.find((d) => d.id === id);
      if (def) {
        newlyUnlocked.push({ ...def, unlockedAt: unlocked[id] });
      }
    }
  }

  if (newlyUnlocked.length > 0) {
    saveUnlocked(unlocked);
  }

  return newlyUnlocked;
}

export function getUnlockedCount(entries: SavingsEntry[]): number {
  return getAllAchievements(entries).filter((a) => a.unlockedAt).length;
}

export function getTotalCount(): number {
  return ACHIEVEMENT_DEFS.length;
}
