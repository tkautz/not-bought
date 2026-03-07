import { useNavigate } from 'react-router-dom';
import { SavingsEntry, PersonalGoal } from '@/lib/types';
import { totalSaved } from '@/lib/savings';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Target, ChevronRight, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCurrency } from '@/lib/currency';

interface GoalCardProps {
  entries: SavingsEntry[];
  goal: PersonalGoal | null;
  onComplete?: () => void;
}

export default function GoalCard({ entries, goal, onComplete }: GoalCardProps) {
  const navigate = useNavigate();

  const fmt = (n: number) => formatCurrency(n);

  // --- No goal set ---
  if (!goal) {
    return (
      <button
        onClick={() => navigate('/goal')}
        className="w-full text-left"
      >
        <Card className="border-dashed border-border/60 bg-muted/20 hover:bg-muted/40 transition-colors cursor-pointer">
          <CardContent className="px-4 py-4 flex items-center gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Target className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground">Set a savings goal</p>
              <p className="text-xs text-muted-foreground">Give yourself something to work toward</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </CardContent>
        </Card>
      </button>
    );
  }

  // --- Goal set ---
  const saved = totalSaved(entries);
  const pct = Math.min(saved / goal.targetAmount, 1);
  const pctDisplay = Math.round(pct * 100);
  const remaining = Math.max(goal.targetAmount - saved, 0);
  const reached = pct >= 1;

  return (
    <Card className={cn(
      'border-border/50 card-elevated card-hover overflow-hidden',
      reached && 'border-primary/40 ring-1 ring-primary/20'
    )}>
      {goal.imageUrl && (
        <div className="relative w-full aspect-video bg-muted/20 overflow-hidden">
          <img
            src={goal.imageUrl}
            alt={goal.title}
            className="w-full h-full object-cover"
          />
          {reached && (
            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
              <span className="bg-primary text-primary-foreground text-sm font-bold px-3 py-1.5 rounded-full shadow-lg">
                Goal reached! 🎉
              </span>
            </div>
          )}
        </div>
      )}

      <CardContent className="px-4 py-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-primary shrink-0" />
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">My Goal</p>
            </div>
            <p className="text-base font-bold text-foreground leading-tight mt-0.5 truncate">{goal.title}</p>
            {goal.description && (
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{goal.description}</p>
            )}
          </div>
          <button
            onClick={() => navigate('/goal')}
            className="shrink-0 text-xs text-muted-foreground hover:text-foreground flex items-center gap-0.5 transition-colors pt-0.5"
          >
            Edit <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                reached ? 'bg-primary' : 'bg-primary/70'
              )}
              style={{ width: `${Math.max(pct * 100, pct > 0 ? 3 : 0)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              <span className="font-semibold text-foreground">{fmt(saved)}</span>
              {' '}saved of {fmt(goal.targetAmount)}
            </span>
            <span className={cn(
              'font-bold tabular-nums',
              reached ? 'text-primary' : 'text-foreground'
            )}>
              {pctDisplay}%
            </span>
          </div>
          {!reached && remaining > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {fmt(remaining)} to go
            </p>
          )}
        </div>

        {/* Complete Goal button — only shown when goal is reached */}
        {reached && onComplete && (
          <Button
            onClick={onComplete}
            className="w-full h-9 text-sm font-semibold gradient-primary hover:opacity-90"
          >
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Complete Goal
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
