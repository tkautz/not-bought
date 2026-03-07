import { getSettings } from './storage';

type RewardMessage = string | ((amount: number) => string);

const GENERAL_REWARDS: RewardMessage[] = [
  (a) => `Future-you just got ${fmtQuick(a)} richer.`,
  'Your wallet just breathed a sigh of relief.',
  "That's willpower in action. Respect.",
  'Another temptation defeated. You are unstoppable.',
  "You just proved you don't need it.",
  'Self-control level: expert.',
  'The urge was strong. You were stronger.',
  "Your bank account says 'thank you.'",
  'Not all heroes wear capes. Some just close the browser tab.',
  "Impulse: 0. You: 1.",
  'Somewhere, your future self is celebrating.',
  'Discipline is a superpower. You just used it.',
  "That money is staying right where it belongs — with you.",
  'You just chose freedom over stuff.',
  'Less clutter, more peace.',
];

const FUN_EQUIVALENCES: ((amount: number) => string | null)[] = [
  (a) => a >= 5 ? `That ${fmtQuick(a)} could buy ${Math.floor(a / 5)} fancy coffees.` : null,
  (a) => a >= 15 ? `That's ${Math.floor(a / 15)} months of streaming you could save instead.` : null,
  (a) => a >= 2 ? `You just saved the equivalent of ${Math.floor(a / 2)} avocados.` : null,
  (a) => a >= 12 ? `That's ${Math.floor(a / 12)} movie tickets worth of self-control.` : null,
  (a) => a >= 1 ? `That's ${Math.floor(a * 4)} gumballs you wisely didn't buy.` : null,
  (a) => a >= 50 ? `${fmtQuick(a)} = a nice dinner out... saved for something better.` : null,
  (a) => a >= 100 ? `${fmtQuick(a)} closer to your next vacation.` : null,
  (a) => a >= 20 ? `That's ${Math.floor(a / 10)} books you could read instead.` : null,
];

const WORK_HOURS: ((amount: number, hourlyWage: number) => string)[] = [
  (a, w) => `That's ${fmtHours(a / w)} of work you don't need to do.`,
  (a, w) => `You'd need to work ${fmtHours(a / w)} to earn that back. Saved.`,
];

function fmtQuick(amount: number): string {
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function fmtHours(hours: number): string {
  if (hours < 1) {
    return `${Math.round(hours * 60)} minutes`;
  }
  return `${hours.toFixed(1)} hours`;
}

export function getRewardMessage(amount: number): string {
  const settings = getSettings();
  const pool: string[] = [];

  // Add general rewards
  for (const r of GENERAL_REWARDS) {
    pool.push(typeof r === 'function' ? r(amount) : r);
  }

  // Add fun equivalences (only those that apply)
  for (const fn of FUN_EQUIVALENCES) {
    const result = fn(amount);
    if (result) pool.push(result);
  }

  // Add work-hour messages if wage is set
  const wage = (settings as Record<string, unknown>).hourlyWage as number | undefined;
  if (wage && wage > 0) {
    for (const fn of WORK_HOURS) {
      pool.push(fn(amount, wage));
    }
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

export function getWorkHoursText(amount: number): string | null {
  const settings = getSettings();
  const wage = (settings as Record<string, unknown>).hourlyWage as number | undefined;
  if (!wage || wage <= 0 || !amount || amount <= 0) return null;
  const hours = amount / wage;
  return `That's ${fmtHours(hours)} of work`;
}
