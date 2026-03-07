import { SavingsEntry } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  entries: SavingsEntry[];
  onDelete: (id: string) => void;
  onEdit: (entry: SavingsEntry) => void;
}

const categoryColors: Record<string, string> = {
  'Food & Drinks': 'bg-orange-400',
  'Shopping': 'bg-pink-400',
  'Entertainment': 'bg-purple-400',
  'Tech': 'bg-blue-400',
  'Clothing': 'bg-rose-400',
  'Travel': 'bg-teal-400',
  'Subscriptions': 'bg-indigo-400',
  'Other': 'bg-gray-400',
};

export default function RecentEntries({ entries, onDelete, onEdit }: Props) {
  const recent = entries.slice(0, 10);

  if (recent.length === 0) {
    return (
      <Card className="border-border/50 card-elevated">
        <CardContent className="pt-6 pb-6 text-center text-muted-foreground text-sm">
          Nothing logged yet — resist a temptation and track it above!
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/60 card-elevated">
      <CardHeader className="pb-2 px-4 pt-4">
        <CardTitle className="text-base font-semibold">Recent Saves</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 space-y-2">
        {recent.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between py-2.5 border-b border-border/30 last:border-0 transition-colors hover:bg-muted/30 -mx-1 px-1 rounded-md"
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              {entry.imageUrl ? (
                <img
                  src={entry.imageUrl}
                  alt={entry.productName || entry.note || ''}
                  className="w-8 h-8 rounded object-cover shrink-0"
                  loading="lazy"
                />
              ) : entry.category ? (
                <div className={`w-2 h-2 rounded-full shrink-0 ${categoryColors[entry.category] || 'bg-gray-400'}`} />
              ) : null}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-semibold text-foreground">
                    ${entry.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                  {entry.category && (
                    <span className="text-xs bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded-md">
                      {entry.category}
                    </span>
                  )}
                </div>
                {entry.note && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{entry.note}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 ml-2">
              <span className="text-xs text-muted-foreground whitespace-nowrap mr-1">
                {format(new Date(entry.createdAt), 'MMM d')}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => onEdit(entry)}
              >
                <Pencil className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => onDelete(entry.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
