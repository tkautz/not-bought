import { Card, CardContent } from '@/components/ui/card';
import { SavingsEntry } from '@/lib/types';
import { totalSaved, savedSince, savedToday, currentStreak } from '@/lib/savings';
import { DollarSign, Calendar, TrendingUp, Flame, Clock } from 'lucide-react';

interface Props {
  entries: SavingsEntry[];
}

function fmt(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

const cards = [
  { label: 'Today', icon: Clock, fn: (e: SavingsEntry[]) => fmt(savedToday(e)) },
  { label: 'Last 7 Days', icon: Calendar, fn: (e: SavingsEntry[]) => fmt(savedSince(e, 7)) },
  { label: 'Last 30 Days', icon: TrendingUp, fn: (e: SavingsEntry[]) => fmt(savedSince(e, 30)) },
  { label: 'Total Saved', icon: DollarSign, fn: (e: SavingsEntry[]) => fmt(totalSaved(e)) },
  { label: 'Streak', icon: Flame, fn: (e: SavingsEntry[]) => `${currentStreak(e)} day${currentStreak(e) !== 1 ? 's' : ''}`, span: true },
];

export default function SummaryCards({ entries }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map(({ label, icon: Icon, fn, span }) => (
        <Card key={label} className={`border-border/50 card-elevated ${span ? 'col-span-2' : ''}`}>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 text-muted-foreground mb-1.5">
              <div className="flex items-center justify-center h-5 w-5 rounded-md bg-primary/10">
                <Icon className="h-3 w-3 text-primary" />
              </div>
              <span className="text-xs font-medium tracking-wide uppercase">{label}</span>
            </div>
            <p className="text-2xl font-bold text-foreground tracking-tight">{fn(entries)}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
