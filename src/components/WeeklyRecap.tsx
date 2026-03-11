import { SavingsEntry } from '@/lib/types';
import { getLastWeekRecap, isRecapDismissed, dismissRecap } from '@/lib/recap';
import { getTierProgress } from '@/lib/saver-tiers';
import { totalSaved, workHoursSavedSince, formatWorkHours } from '@/lib/savings';
import { getSettings } from '@/lib/storage';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, TrendingUp, Trophy, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { formatCurrencyCompact } from '@/lib/currency';

interface Props {
  entries: SavingsEntry[];
  onShare?: () => void;
}

export default function WeeklyRecap({ entries, onShare }: Props) {
  const [dismissed, setDismissed] = useState(isRecapDismissed());
  const recap = getLastWeekRecap(entries);

  if (!recap || dismissed) return null;

  const total = totalSaved(entries);
  const { tier, nextTier, progressPercent } = getTierProgress(total);
  const settings = getSettings();
  const weeklyWorkHours = settings.hourlyWage && settings.hourlyWage > 0
    ? workHoursSavedSince(entries, 7, settings.hourlyWage)
    : null;

  const handleDismiss = () => {
    dismissRecap();
    setDismissed(true);
  };

  return (
    <Card className="card-elevated border-primary/20 bg-gradient-to-br from-primary/5 via-background to-accent/5 overflow-hidden relative">
      <button
        onClick={handleDismiss}
        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground z-10"
      >
        <X className="h-4 w-4" />
      </button>
      <CardContent className="pt-5 pb-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wide text-accent">
            Your Week in Review
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-card/60 rounded-lg p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp className="h-3 w-3 text-primary" />
              <span className="text-[10px] text-muted-foreground uppercase font-medium">Saved</span>
            </div>
            <p className="text-xl font-bold text-foreground">{formatCurrencyCompact(recap.totalSaved)}</p>
            <p className="text-[10px] text-muted-foreground">{recap.itemCount} item{recap.itemCount !== 1 ? 's' : ''} resisted</p>
            {weeklyWorkHours !== null && weeklyWorkHours > 0 && (
              <p className="text-[10px] text-muted-foreground">{formatWorkHours(weeklyWorkHours)} of work saved</p>
            )}
          </div>

          {recap.biggestWin && (
            <div className="bg-card/60 rounded-lg p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Trophy className="h-3 w-3 text-accent" />
                <span className="text-[10px] text-muted-foreground uppercase font-medium">Biggest Win</span>
              </div>
              <p className="text-xl font-bold text-foreground">{formatCurrencyCompact(recap.biggestWin.amount)}</p>
              <p className="text-[10px] text-muted-foreground truncate">
                {recap.biggestWin.note || recap.biggestWin.productName || 'Unknown item'}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">
              {tier.icon} {tier.name}
            </span>
            {nextTier && (
              <span className="text-[10px] text-muted-foreground">
                {progressPercent}% to {nextTier.name}
              </span>
            )}
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {onShare && (
          <Button
            variant="outline"
            size="sm"
            className="w-full text-xs"
            onClick={onShare}
          >
            Share your week
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
