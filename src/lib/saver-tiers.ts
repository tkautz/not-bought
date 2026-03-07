export interface SaverTier {
  level: number;
  name: string;
  icon: string;
  minAmount: number;
  maxAmount: number | null; // null = no cap (top tier)
}

const TIERS: SaverTier[] = [
  { level: 1, name: 'Curious Saver', icon: '\u{1F331}', minAmount: 0, maxAmount: 50 },
  { level: 2, name: 'Mindful Spender', icon: '\u{1F9E0}', minAmount: 50, maxAmount: 250 },
  { level: 3, name: 'Savings Apprentice', icon: '\u{1F4DA}', minAmount: 250, maxAmount: 1000 },
  { level: 4, name: 'Impulse Tamer', icon: '\u{1F6E1}\u{FE0F}', minAmount: 1000, maxAmount: 2500 },
  { level: 5, name: 'Financial Ninja', icon: '\u{1F977}', minAmount: 2500, maxAmount: 5000 },
  { level: 6, name: 'Zen Master', icon: '\u{1F9D8}', minAmount: 5000, maxAmount: 10000 },
  { level: 7, name: 'Legendary Saver', icon: '\u{1F451}', minAmount: 10000, maxAmount: null },
];

export function getTier(totalSaved: number): SaverTier {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (totalSaved >= TIERS[i].minAmount) {
      return TIERS[i];
    }
  }
  return TIERS[0];
}

export interface TierProgress {
  tier: SaverTier;
  nextTier: SaverTier | null;
  progressPercent: number; // 0-100
  amountToNext: number;
}

export function getTierProgress(totalSaved: number): TierProgress {
  const tier = getTier(totalSaved);
  const nextIndex = TIERS.findIndex((t) => t.level === tier.level) + 1;
  const nextTier = nextIndex < TIERS.length ? TIERS[nextIndex] : null;

  if (!nextTier) {
    return { tier, nextTier: null, progressPercent: 100, amountToNext: 0 };
  }

  const rangeSize = nextTier.minAmount - tier.minAmount;
  const progress = totalSaved - tier.minAmount;
  const progressPercent = Math.min(100, Math.round((progress / rangeSize) * 100));
  const amountToNext = nextTier.minAmount - totalSaved;

  return { tier, nextTier, progressPercent, amountToNext };
}

const TIER_KEY = 'notbought-last-tier-level';

export function checkTierUp(totalSaved: number): SaverTier | null {
  const tier = getTier(totalSaved);
  try {
    const lastLevel = parseInt(localStorage.getItem(TIER_KEY) || '0', 10);
    if (tier.level > lastLevel) {
      localStorage.setItem(TIER_KEY, String(tier.level));
      return tier;
    }
  } catch {
    // ignore
  }
  return null;
}

export function getAllTiers(): SaverTier[] {
  return TIERS;
}
