export interface SavingsEntry {
  id: string;
  amount: number;
  note?: string;
  category?: string;
  createdAt: string; // ISO date string
}

export const CATEGORIES = [
  'Food & Drinks',
  'Shopping',
  'Entertainment',
  'Tech',
  'Clothing',
  'Travel',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];
