export interface SavingsEntry {
  id: string;
  amount: number;
  note?: string;
  category?: string;
  createdAt: string; // ISO date string
  imageUrl?: string;
  productUrl?: string;
  productName?: string;
  emoji?: string;
}

export const CATEGORIES = [
  'Food & Drinks',
  'Shopping',
  'Entertainment',
  'Tech',
  'Clothing',
  'Travel',
  'Subscriptions',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface AppSettings {
  annualReturnRate: number;
  inflationRate: number;
  currency: string;
  projectionYears: [number, number, number];
  hourlyWage?: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  annualReturnRate: 0.07,
  inflationRate: 0.03,
  currency: 'USD',
  projectionYears: [1, 5, 10],
};

export interface PersonalGoal {
  title: string;
  targetAmount: number;
  description?: string;
  imageUrl?: string;
  productUrl?: string;
  productName?: string;
}

export interface CompletedGoal extends PersonalGoal {
  completedAt: string; // ISO date string
  amountSaved: number;
}
