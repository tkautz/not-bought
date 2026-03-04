import { SavingsEntry } from '@/lib/types';
import { lumpSumGrowth } from '@/lib/savings';
import { getSettings } from '@/lib/storage';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Wallet } from 'lucide-react';

interface Props {
  entries: SavingsEntry[];
}

function fmt(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

export default function ActualSavingsCard({ entries }: Props) {
  const settings = getSettings();
  const result = lumpSumGrowth(
    entries,
    settings.annualReturnRate,
    settings.projectionYears
  );

  if (result.principal === 0) return null;

  const returnPct = Math.round(settings.annualReturnRate * 100);

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5 card-elevated">
      <CardHeader className="pb-2 px-4 pt-4">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center h-6 w-6 rounded-lg bg-primary/15">
            <Wallet className="h-3.5 w-3.5 text-primary" />
          </div>
          <CardTitle className="text-base font-semibold">Your Savings, Invested</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        <div>
          <p className="text-3xl font-bold text-foreground tracking-tight font-heading">
            {fmt(result.principal)}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            actually saved — if you invested it today:
          </p>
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
        <p className="text-[10px] text-muted-foreground">
          Lump sum at {returnPct}% annual return, compounded yearly
        </p>
      </CardContent>
    </Card>
  );
}
