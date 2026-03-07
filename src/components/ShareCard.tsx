import { forwardRef } from 'react';
import { SavingsEntry } from '@/lib/types';
import { getTierProgress } from '@/lib/saver-tiers';
import { totalSaved, currentStreak } from '@/lib/savings';
import { formatCurrencyCompact } from '@/lib/currency';

interface ItemShareCardProps {
  entry: SavingsEntry;
  entries: SavingsEntry[];
}

export const ItemShareCard = forwardRef<HTMLDivElement, ItemShareCardProps>(
  function ItemShareCard({ entry, entries }, ref) {
    const total = totalSaved(entries);
    const streak = currentStreak(entries);
    const { tier } = getTierProgress(total);

    return (
      <div
        ref={ref}
        className="w-[360px] bg-gradient-to-br from-[hsl(162,63%,38%)] via-[hsl(162,50%,28%)] to-[hsl(165,40%,15%)] rounded-2xl p-6 text-white"
        style={{ fontFamily: "'DM Sans', sans-serif" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-semibold opacity-90">NotBought</span>
          <span className="text-xs bg-white/15 backdrop-blur-sm rounded-full px-2.5 py-0.5 font-medium">
            {tier.icon} {tier.name}
          </span>
        </div>

        {/* Stamp */}
        <div className="relative bg-white/10 backdrop-blur-sm rounded-xl p-4 mb-4">
          {entry.imageUrl && (
            <img
              src={entry.imageUrl}
              alt=""
              className="w-full h-40 object-contain rounded-lg mb-3"
            />
          )}
          <div className="text-center">
            <p className="text-sm opacity-80 mb-1">
              {entry.note || entry.productName || 'Something tempting'}
            </p>
            <p className="text-3xl font-bold">{formatCurrencyCompact(entry.amount)}</p>
          </div>
          {/* DIDN'T BUY IT stamp */}
          <div className="absolute -rotate-12 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-4 border-red-400/80 rounded-lg px-4 py-1.5 pointer-events-none">
            <p className="text-red-300 font-bold text-xl tracking-wider whitespace-nowrap">
              DIDN'T BUY IT
            </p>
          </div>
        </div>

        {/* Stats footer */}
        <div className="flex items-center justify-between text-xs opacity-80">
          <span>Total saved: {formatCurrencyCompact(total)}</span>
          {streak > 0 && <span>{streak} day streak</span>}
        </div>
      </div>
    );
  }
);

interface StatsShareCardProps {
  entries: SavingsEntry[];
}

export const StatsShareCard = forwardRef<HTMLDivElement, StatsShareCardProps>(
  function StatsShareCard({ entries }, ref) {
    const total = totalSaved(entries);
    const streak = currentStreak(entries);
    const { tier, nextTier, progressPercent } = getTierProgress(total);

    return (
      <div
        ref={ref}
        className="w-[360px] bg-gradient-to-br from-[hsl(162,63%,38%)] via-[hsl(162,50%,28%)] to-[hsl(165,40%,15%)] rounded-2xl p-6 text-white"
        style={{ fontFamily: "'DM Sans', sans-serif" }}
      >
        {/* Header */}
        <div className="text-center mb-5">
          <span className="text-sm font-semibold opacity-90">NotBought</span>
        </div>

        {/* Main stat */}
        <div className="text-center mb-5">
          <p className="text-sm opacity-70 mb-1">Total Saved</p>
          <p className="text-5xl font-bold tracking-tight">{formatCurrencyCompact(total)}</p>
          <p className="text-sm opacity-70 mt-1">
            by saying no to {entries.length} thing{entries.length !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-white/10 rounded-xl p-3 text-center">
            <p className="text-2xl font-bold">{streak}</p>
            <p className="text-xs opacity-70">Day Streak</p>
          </div>
          <div className="bg-white/10 rounded-xl p-3 text-center">
            <p className="text-2xl">{tier.icon}</p>
            <p className="text-xs font-medium">{tier.name}</p>
          </div>
        </div>

        {/* Tier progress */}
        {nextTier && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs opacity-70">
              <span>{tier.name}</span>
              <span>{nextTier.name}</span>
            </div>
            <div className="h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-white/60 rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>
    );
  }
);
