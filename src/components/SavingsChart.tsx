import { SavingsEntry } from '@/lib/types';
import { dailyTotals } from '@/lib/savings';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Props {
  entries: SavingsEntry[];
}

const chartConfig = {
  amount: {
    label: 'Saved',
    color: 'hsl(var(--primary))',
  },
};

export default function SavingsChart({ entries }: Props) {
  const data = dailyTotals(entries, 14);

  return (
    <Card className="border-border/50 card-elevated">
      <CardHeader className="pb-2 px-4 pt-4">
        <CardTitle className="text-base font-semibold">Last 14 Days</CardTitle>
        <p className="text-xs text-muted-foreground">Your daily wins</p>
      </CardHeader>
      <CardContent className="px-2 pb-3">
        <ChartContainer config={chartConfig} className="h-[180px] w-full">
          <BarChart data={data}>
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              fontSize={10}
              tickMargin={4}
              interval="preserveStartEnd"
            />
            <YAxis hide />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar
              dataKey="amount"
              fill="hsl(var(--primary))"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
