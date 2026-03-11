import { Card, CardContent } from '@/components/ui/card';
import { SavingsEntry } from '@/lib/types';
import { totalSaved, savedSince, savedToday, currentStreak, lumpSumGrowth, totalWorkHoursSaved, formatWorkHours } from '@/lib/savings';
import { getSettings } from '@/lib/storage';
import { DollarSign, Calendar, TrendingUp, Flame, Clock, Wallet, Share2, Briefcase } from 'lucide-react';
import { formatCurrencyCompact } from '@/lib/currency';
import { getTierProgress } from '@/lib/saver-tiers';
import StreakCalendar from './StreakCalendar';

interface Props {
  entries: SavingsEntry[];
  onShareStats?: () => void;
}

function fmt(n: number) {
  return formatCurrencyCompact(n);
}

const cards = [
  { label: 'Today', icon: Clock, fn: (e: SavingsEntry[]) => fmt(savedToday(e)), key: 'today' },
  { label: 'Last 7 Days', icon: Calendar, fn: (e: SavingsEntry[]) => fmt(savedSince(e, 7)), key: '7d' },
  { label: 'Last 30 Days', icon: TrendingUp, fn: (e: SavingsEntry[]) => fmt(savedSince(e, 30)), key: '30d' },
  { label: 'Total Saved', icon: DollarSign, fn: (e: SavingsEntry[]) => fmt(totalSaved(e)), key: 'total' },
];

export default function SummaryCards({ entries, onShareStats }: Props) {
  const streak = currentStreak(entries);
  const settings = getSettings();
  const result = lumpSumGrowth(entries, settings.annualReturnRate, settings.projectionYears);
  const hasStreak = streak > 0;
  const returnPct = Math.round(settings.annualReturnRate * 100);
  const total = totalSaved(entries);
  const { tier, nextTier, progressPercent, amountToNext } = getTierProgress(total);

  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map(({ label, icon: Icon, fn, key }) => {
        const isTotal = key === 'total';

        return (
          <Card
            key={label}
            className={`card-elevated card-hover ${
              isTotal ? 'border-primary/25 bg-primary/5' : 'border-border/50'
            }`}
          >
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-1.5 text-muted-foreground mb-1.5">
                <div className={`flex items-center justify-center h-5 w-5 rounded-md ${
                  isTotal ? 'bg-primary/15' : 'bg-primary/10'
                }`}>
                  <Icon className={`h-3 w-3 ${isTotal ? 'text-primary' : 'text-primary'}`} />
                </div>
                <span className="text-xs font-medium tracking-wide uppercase flex-1">{label}</span>
                {isTotal && total > 0 && onShareStats && (
                  <button
                    onClick={onShareStats}
                    className="text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-md p-1 -mr-1 transition-colors"
                    title="Share your savings"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="text-2xl font-bold text-foreground tracking-tight">{fn(entries)}</p>
            </CardContent>
          </Card>
        );
      })}

      {/* Work Hours Saved Card */}
      {settings.hourlyWage && settings.hourlyWage > 0 && total > 0 && (() => {
        const hours = totalWorkHoursSaved(entries, settings.hourlyWage!);
        return (
          <Card className="col-span-2 card-elevated card-hover border-primary/20 bg-gradient-to-r from-primary/5 to-accent/5">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-1.5 text-muted-foreground mb-1.5">
                <div className="flex items-center justify-center h-5 w-5 rounded-md bg-primary/15">
                  <Briefcase className="h-3 w-3 text-primary" />
                </div>
                <span className="text-xs font-medium tracking-wide uppercase">Work Hours Saved</span>
              </div>
              <p className="text-2xl font-bold text-foreground tracking-tight">{formatWorkHours(hours)}</p>
              <p className="text-[10px] text-muted-foreground">
                Based on {fmt(settings.hourlyWage!)}/hr wage — that's {formatWorkHours(hours)} you didn't have to work
              </p>
            </CardContent>
          </Card>
        );
      })()}

      {/* Tier Progress Card */}
      {total > 0 && (
        <Card className="col-span-2 card-elevated border-primary/20 bg-gradient-to-r from-primary/5 to-accent/5">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">{tier.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-foreground">{tier.name}</p>
                  <p className="text-[10px] text-muted-foreground">Level {tier.level}</p>
                </div>
              </div>
              {nextTier && (
                <span className="text-xs text-muted-foreground">
                  {fmt(amountToNext)} to {nextTier.icon} {nextTier.name}
                </span>
              )}
            </div>
            {nextTier && (
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}
            {!nextTier && (
              <p className="text-xs text-primary font-medium">Max level reached!</p>
            )}
          </CardContent>
        </Card>
      )}

      {result.principal > 0 && (
        <Card className="col-span-2 card-elevated border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 text-muted-foreground mb-2">
              <div className="flex items-center justify-center h-5 w-5 rounded-md bg-primary/15">
                <Wallet className="h-3 w-3 text-primary" />
              </div>
              <span className="text-xs font-medium tracking-wide uppercase">If You Invested {fmt(result.principal)}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {result.projections.map((proj) => (
                <div key={proj.years} className="bg-card/60 rounded-lg p-2.5">
                  <p className="text-xs text-muted-foreground font-medium">
                    {proj.years} Year{proj.years !== 1 ? 's' : ''}
                  </p>
                  <p className="font-bold text-foreground text-lg tracking-tight">{fmt(proj.futureValue)}</p>
                  <p className="text-xs text-primary font-medium">+{fmt(proj.gain)}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground mt-2">
              Lump sum at {returnPct}% annual return
            </p>
          </CardContent>
        </Card>
      )}

      <Card
        className={`col-span-2 card-elevated card-hover ${
          hasStreak ? 'border-accent/25 bg-accent/5' : 'border-border/50'
        }`}
      >
        <CardContent className="pt-4 pb-3 px-4">
          <div className="flex items-center gap-1.5 text-muted-foreground mb-1.5">
            <div className={`flex items-center justify-center h-5 w-5 rounded-md ${
              hasStreak ? 'bg-accent/15' : 'bg-primary/10'
            }`}>
              <Flame className={`h-3 w-3 ${hasStreak ? 'text-accent' : 'text-primary'}`} />
            </div>
            <span className="text-xs font-medium tracking-wide uppercase">Streak</span>
          </div>
          <p className="text-2xl font-bold text-foreground tracking-tight">
            {streak} day{streak !== 1 ? 's' : ''}
          </p>
          <StreakCalendar entries={entries} />
        </CardContent>
      </Card>
    </div>
  );
}
