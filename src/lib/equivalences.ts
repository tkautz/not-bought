interface Equivalence {
  name: string;
  unitCost: number; // cost per unit in USD
  unit: string;
  emoji: string;
}

const EQUIVALENCES: Equivalence[] = [
  { name: 'coffees', unitCost: 5, unit: 'coffee', emoji: '\u{2615}' },
  { name: 'streaming months', unitCost: 15, unit: 'month of streaming', emoji: '\u{1F3AC}' },
  { name: 'books', unitCost: 12, unit: 'book', emoji: '\u{1F4DA}' },
  { name: 'movie tickets', unitCost: 14, unit: 'movie ticket', emoji: '\u{1F39F}\u{FE0F}' },
  { name: 'avocado toasts', unitCost: 10, unit: 'avocado toast', emoji: '\u{1F951}' },
  { name: 'gym sessions', unitCost: 12, unit: 'gym session', emoji: '\u{1F4AA}' },
  { name: 'houseplants', unitCost: 15, unit: 'houseplant', emoji: '\u{1FAB4}' },
  { name: 'pizza nights', unitCost: 20, unit: 'pizza night', emoji: '\u{1F355}' },
  { name: 'songs on iTunes', unitCost: 1.29, unit: 'song', emoji: '\u{1F3B5}' },
  { name: 'gumballs', unitCost: 0.25, unit: 'gumball', emoji: '\u{1F36C}' },
  { name: 'nice dinners', unitCost: 50, unit: 'dinner out', emoji: '\u{1F37D}\u{FE0F}' },
  { name: 'tank fill-ups', unitCost: 60, unit: 'tank of gas', emoji: '\u{26FD}' },
  { name: 'concert tickets', unitCost: 80, unit: 'concert ticket', emoji: '\u{1F3B6}' },
  { name: 'weekend getaways', unitCost: 300, unit: 'weekend getaway', emoji: '\u{1F3D6}\u{FE0F}' },
  { name: 'flights', unitCost: 250, unit: 'domestic flight', emoji: '\u{2708}\u{FE0F}' },
];

export interface EquivalenceResult {
  emoji: string;
  text: string;
}

export function getEquivalence(amount: number): EquivalenceResult {
  // Filter to equivalences where you can buy at least 1 unit
  const viable = EQUIVALENCES.filter((eq) => amount >= eq.unitCost);
  if (viable.length === 0) {
    return { emoji: '\u{1F4B0}', text: `${fmt(amount)} saved and growing` };
  }

  const pick = viable[Math.floor(Math.random() * viable.length)];
  const count = Math.floor(amount / pick.unitCost);

  if (count === 1) {
    return { emoji: pick.emoji, text: `That's worth 1 ${pick.unit}` };
  }
  return { emoji: pick.emoji, text: `That's worth ${count} ${pick.name}` };
}

function fmt(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}
