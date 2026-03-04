import { SavingsEntry } from '@/lib/types';
import { projection } from '@/lib/savings';
import { getSettings } from '@/lib/storage';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Rocket } from 'lucide-react';

interface Props {
  entries: SavingsEntry[];
}

function fmt(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

export default function ProjectionCard({ entries }: Props) {
  const settings = getSettings();
  const p = projection(
    entries,
    settings.annualReturnRate,
    settings.inflationRate,
    settings.projectionYears
  );

  if (p.monthlyRate === 0) {
    return null;
  }

  const returnPct = Math.round(settings.annualReturnRate * 100);

  return (
    <Card className="border-border/50 bg-gradient-to-br from-secondary/30 via-transparent to-accent/5 card-elevated">
      <CardHeader className="pb-2 px-4 pt-4">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center h-6 w-6 rounded-lg bg-accent/15">
            <Rocket className="h-3.5 w-3.5 text-accent" />
          </div>
          <CardTitle className="text-base font-semibold">If You Keep Going...</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          At your current pace of <strong className="text-foreground">{fmt(p.monthlyRate)}/mo</strong>:
        </p>
        <div className="grid grid-cols-3 gap-3">
          {p.projections.map((proj) => (
            <div key={proj.years} className="bg-card/60 rounded-lg p-2.5">
              <p className="text-xs text-muted-foreground font-medium">{proj.years} Year{proj.years !== 1 ? 's' : ''}</p>
              <p className="font-bold text-foreground text-lg tracking-tight">{fmt(proj.withoutReturn)}</p>
              <p className="text-xs text-primary font-medium">+{fmt(proj.withReturn - proj.withoutReturn)} invested</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {fmt(proj.inflationAdjusted)} real
              </p>
            </div>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground">
          Based on {returnPct}% annual return, {Math.round(settings.inflationRate * 100)}% inflation, compounded monthly
        </p>
      </CardContent>
    </Card>
  );
}
