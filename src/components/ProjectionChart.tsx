import { useState } from 'react';
import { SavingsEntry } from '@/lib/types';
import { savedSince, projectionTimeSeries } from '@/lib/savings';
import { getSettings } from '@/lib/storage';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { AreaChart, Area, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LineChart } from 'lucide-react';

interface Props {
  entries: SavingsEntry[];
}

const chartConfig = {
  saved: {
    label: 'Saved',
    color: 'hsl(var(--primary))',
  },
  invested: {
    label: 'If Invested',
    color: 'hsl(var(--accent))',
  },
};

function fmtAxis(n: number) {
  if (n >= 1000) return `$${(n / 1000).toFixed(0)}k`;
  return `$${n.toFixed(0)}`;
}

export default function ProjectionChart({ entries }: Props) {
  const settings = getSettings();
  const [selectedYears, setSelectedYears] = useState(
    String(settings.projectionYears[1])
  );

  const monthlyRate = savedSince(entries, 30);
  if (monthlyRate === 0) return null;

  const years = parseInt(selectedYears);
  const totalMonths = years * 12;
  const data = projectionTimeSeries(monthlyRate, settings.annualReturnRate, totalMonths);

  // Only show a subset of labels to avoid clutter
  const step = Math.max(1, Math.floor(totalMonths / 8));
  const filteredData = data.filter((_, i) => i % step === 0 || i === data.length - 1);

  return (
    <Card className="border-border/50 card-elevated">
      <CardHeader className="pb-2 px-4 pt-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LineChart className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-semibold">Growth Projection</CardTitle>
          </div>
          <Tabs value={selectedYears} onValueChange={setSelectedYears}>
            <TabsList className="h-7">
              {settings.projectionYears.map((y) => (
                <TabsTrigger key={y} value={String(y)} className="text-xs px-2 h-5">
                  {y}y
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>
      <CardContent className="px-2 pb-3">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <AreaChart data={filteredData}>
            <defs>
              <linearGradient id="gradSaved" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="gradInvested" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              fontSize={10}
              tickMargin={4}
            />
            <YAxis
              tickFormatter={fmtAxis}
              tickLine={false}
              axisLine={false}
              fontSize={10}
              width={45}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) =>
                    `$${Number(value).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
                  }
                />
              }
            />
            <Area
              type="monotone"
              dataKey="saved"
              stroke="hsl(var(--primary))"
              fill="url(#gradSaved)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="invested"
              stroke="hsl(var(--accent))"
              fill="url(#gradInvested)"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
        <div className="flex items-center justify-center gap-4 mt-1">
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-primary" />
            <span className="text-[10px] text-muted-foreground">Raw Savings</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2 w-2 rounded-full bg-accent" />
            <span className="text-[10px] text-muted-foreground">If Invested ({Math.round(settings.annualReturnRate * 100)}% return)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
