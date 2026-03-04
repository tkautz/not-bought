import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getEntries } from '@/lib/storage';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ExternalLink, ShoppingBag, PackageOpen } from 'lucide-react';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import { format } from 'date-fns';

function fmt(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

const CATEGORY_COLORS: Record<string, string> = {
  'Food & Drinks': 'bg-orange-500/15 text-orange-600',
  'Shopping': 'bg-pink-500/15 text-pink-600',
  'Entertainment': 'bg-purple-500/15 text-purple-600',
  'Tech': 'bg-blue-500/15 text-blue-600',
  'Clothing': 'bg-rose-500/15 text-rose-600',
  'Travel': 'bg-teal-500/15 text-teal-600',
  'Subscriptions': 'bg-indigo-500/15 text-indigo-600',
  'Other': 'bg-gray-500/15 text-gray-600',
};

const CATEGORY_ICONS: Record<string, string> = {
  'Food & Drinks': '\u{1F354}',
  'Shopping': '\u{1F6CD}\u{FE0F}',
  'Entertainment': '\u{1F3AC}',
  'Tech': '\u{1F4BB}',
  'Clothing': '\u{1F455}',
  'Travel': '\u{2708}\u{FE0F}',
  'Subscriptions': '\u{1F4F1}',
  'Other': '\u{1F4E6}',
};

export default function Collection() {
  const navigate = useNavigate();
  const [entries] = useState(() => getEntries().filter(e => e.imageUrl || e.category));
  const totalAmount = entries.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-4 py-6 space-y-5 pb-24">
        <header className="flex items-center gap-3 pt-2 pb-1">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <RobotPiggyIcon className="shrink-0 h-10 w-10" size="sm" />
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight leading-none font-heading">
              Collection
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">Things you wisely didn't buy</p>
          </div>
        </header>

        {entries.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShoppingBag className="h-4 w-4" />
            <span>{entries.length} item{entries.length !== 1 ? 's' : ''} resisted · {fmt(totalAmount)} saved</span>
          </div>
        )}

        {entries.length === 0 ? (
          <Card className="card-elevated border-border/50">
            <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-3">
              <PackageOpen className="h-12 w-12 text-muted-foreground/40" />
              <div>
                <p className="font-semibold text-foreground">No products captured yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Save items with a category or product link to build your collection of things you didn't buy!
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {entries.map((entry) => (
              <Card key={entry.id} className="card-elevated border-border/50 overflow-hidden">
                <div className="aspect-square bg-muted/30 relative flex items-center justify-center">
                  {entry.imageUrl ? (
                    <img
                      src={entry.imageUrl}
                      alt={entry.productName || entry.note || 'Product'}
                      className="w-full h-full object-contain p-2"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-5xl" role="img" aria-label={entry.category || 'item'}>
                      {CATEGORY_ICONS[entry.category || 'Other'] || CATEGORY_ICONS['Other']}
                    </span>
                  )}
                  {entry.productUrl && (
                    <a
                      href={entry.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute top-2 right-2 h-7 w-7 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center hover:bg-card transition-colors border border-border/50"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </a>
                  )}
                  {entry.camelCamelCamelUrl && (
                    <a
                      href={entry.camelCamelCamelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute top-2 left-2 h-7 px-1.5 rounded-full bg-card/80 backdrop-blur-sm flex items-center justify-center hover:bg-card transition-colors border border-border/50"
                      title="View price history"
                    >
                      <span className="text-[10px] text-muted-foreground font-medium">CCC</span>
                    </a>
                  )}
                </div>
                <CardContent className="p-3 space-y-1">
                  <p className="text-sm font-medium text-foreground line-clamp-2 leading-tight">
                    {entry.productName || entry.note || 'Unnamed item'}
                  </p>
                  <p className="text-lg font-bold text-primary tracking-tight">{fmt(entry.amount)}</p>
                  <div className="flex items-center gap-2">
                    {entry.category && (
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${CATEGORY_COLORS[entry.category] || CATEGORY_COLORS['Other']}`}>
                        {entry.category}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      {format(new Date(entry.createdAt), 'MMM d, yyyy')}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
