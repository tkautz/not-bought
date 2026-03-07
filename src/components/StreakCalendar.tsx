import { SavingsEntry } from '@/lib/types';
import { startOfDay, subDays, format } from 'date-fns';

interface Props {
  entries: SavingsEntry[];
}

export default function StreakCalendar({ entries }: Props) {
  const today = startOfDay(new Date());
  const days = 28; // 4 weeks
  const entryDays = new Set(
    entries.map((e) => startOfDay(new Date(e.createdAt)).toISOString())
  );

  const grid: { date: Date; hasEntry: boolean; label: string }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = subDays(today, i);
    grid.push({
      date,
      hasEntry: entryDays.has(date.toISOString()),
      label: format(date, 'MMM d'),
    });
  }

  return (
    <div className="mt-2">
      <div className="grid grid-cols-7 gap-1">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <div key={i} className="text-[9px] text-muted-foreground text-center font-medium">
            {d}
          </div>
        ))}
        {grid.map((day, i) => (
          <div
            key={i}
            title={`${day.label}${day.hasEntry ? ' - Saved!' : ''}`}
            className={`aspect-square rounded-sm transition-colors ${
              day.hasEntry
                ? 'bg-primary shadow-sm shadow-primary/20'
                : 'bg-muted/40'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
