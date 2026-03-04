import { SavingsEntry } from '@/lib/types';
import { projection } from '@/lib/savings';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Rocket } from 'lucide-react';

interface Props {
  entries: SavingsEntry[];
}

function fmt(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

export default function ProjectionCard({ entries }: Props) {
  const p = projection(entries);

  if (p.monthlyRate === 0) {
    return null;
  }

  return (
    <Card className="border-border/60 bg-secondary/40">
      <CardHeader className="pb-2 px-4 pt-4">
        <div className="flex items-center gap-2">
          <Rocket className="h-4 w-4 text-accent" />
          <CardTitle className="text-base font-semibold">If You Keep Going…</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          At your current pace of <strong className="text-foreground">{fmt(p.monthlyRate)}/mo</strong>:
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-muted-foreground">1 Year</p>
            <p className="font-bold text-foreground">{fmt(p.oneYearNoReturn)}</p>
            <p className="text-xs text-primary">+{fmt(p.oneYear - p.oneYearNoReturn)} invested</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">5 Years</p>
            <p className="font-bold text-foreground">{fmt(p.fiveYearNoReturn)}</p>
            <p className="text-xs text-primary">+{fmt(p.fiveYear - p.fiveYearNoReturn)} invested</p>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground">Based on 5% annual return, compounded monthly</p>
      </CardContent>
    </Card>
  );
}
