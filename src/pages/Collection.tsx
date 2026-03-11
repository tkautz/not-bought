import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getEntries, deleteEntry, updateEntry } from '@/lib/storage';
import { SavingsEntry, CATEGORIES } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ArrowLeft, ExternalLink, ShoppingBag, PackageOpen, Search, Pencil, Trash2, Share2, Star } from 'lucide-react';
import SharePreviewSheet from '@/components/SharePreviewSheet';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import EditEntryDialog from '@/components/EditEntryDialog';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { formatCurrencyCompact } from '@/lib/currency';
import { getSettings } from '@/lib/storage';
import { formatWorkHours } from '@/lib/savings';

function fmt(n: number) {
  return formatCurrencyCompact(n);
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

type SortOrder = 'newest' | 'oldest' | 'highest' | 'lowest';

export default function Collection() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<SavingsEntry[]>(() => getEntries());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [editingEntry, setEditingEntry] = useState<SavingsEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sharingEntry, setSharingEntry] = useState<SavingsEntry | null>(null);

  const hourlyWage = useMemo(() => getSettings().hourlyWage || 0, []);

  const biggestWins = useMemo(() => {
    if (entries.length < 3) return [];
    return [...entries].sort((a, b) => b.amount - a.amount).slice(0, 3);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    let result = entries;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(e =>
        (e.note?.toLowerCase().includes(q)) ||
        (e.productName?.toLowerCase().includes(q)) ||
        (e.category?.toLowerCase().includes(q))
      );
    }

    if (categoryFilter !== 'all') {
      result = result.filter(e => e.category === categoryFilter);
    }

    switch (sortOrder) {
      case 'newest':
        result = [...result].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case 'oldest':
        result = [...result].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
      case 'highest':
        result = [...result].sort((a, b) => b.amount - a.amount);
        break;
      case 'lowest':
        result = [...result].sort((a, b) => a.amount - b.amount);
        break;
    }

    return result;
  }, [entries, searchQuery, categoryFilter, sortOrder]);

  const filteredTotal = useMemo(
    () => filteredEntries.reduce((sum, e) => sum + e.amount, 0),
    [filteredEntries],
  );

  const handleDelete = useCallback((id: string) => {
    const updated = deleteEntry(id);
    setEntries(updated);
    setDeletingId(null);
    toast('Entry removed');
  }, []);

  const handleEdit = useCallback((id: string, updates: Partial<Omit<SavingsEntry, 'id' | 'createdAt'>>) => {
    const updated = updateEntry(id, updates);
    setEntries(updated);
    setEditingEntry(null);
    toast.success('Entry updated');
  }, []);

  const hasFilters = searchQuery.trim() || categoryFilter !== 'all';

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md sm:max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-24">
        <header className="flex items-center gap-3 pt-2 pb-3 border-b border-border/30">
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
          <>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <ShoppingBag className="h-4 w-4" />
              <span>
                {hasFilters
                  ? `${filteredEntries.length} of ${entries.length} item${entries.length !== 1 ? 's' : ''} · ${fmt(filteredTotal)} saved`
                  : `${entries.length} item${entries.length !== 1 ? 's' : ''} resisted · ${fmt(filteredTotal)} saved`
                }
              </span>
            </div>

            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search entries..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-10 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="h-9 text-xs flex-1">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as SortOrder)}>
                  <SelectTrigger className="h-9 text-xs flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest first</SelectItem>
                    <SelectItem value="oldest">Oldest first</SelectItem>
                    <SelectItem value="highest">Highest amount</SelectItem>
                    <SelectItem value="lowest">Lowest amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </>
        )}

        {entries.length === 0 ? (
          <Card className="card-elevated border-border/50">
            <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-4">
              <RobotPiggyIcon className="h-16 w-16 opacity-85" />
              <div>
                <p className="font-heading font-semibold text-lg text-foreground">Nothing here yet!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Every impulse you resist is a win worth remembering. Log your first one.
                </p>
              </div>
              <Button onClick={() => navigate('/')} className="gradient-primary">
                Log your first save
              </Button>
            </CardContent>
          </Card>
        ) : biggestWins.length >= 3 && !hasFilters ? (
          <>
            {/* Biggest Wins */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-foreground">Biggest Wins</h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {biggestWins.map((entry) => (
                  <Card key={entry.id} className="card-elevated border-accent/20 bg-accent/5 overflow-hidden">
                    <div className="aspect-square bg-muted/30 relative flex items-center justify-center">
                      {entry.imageUrl ? (
                        <img
                          src={entry.imageUrl}
                          alt={entry.productName || entry.note || ''}
                          className="w-full h-full object-contain p-1"
                          loading="lazy"
                        />
                      ) : (
                        <span className="text-3xl" role="img" aria-label={entry.note || entry.category || 'item'}>
                          {entry.emoji || CATEGORY_ICONS[entry.category || 'Other'] || CATEGORY_ICONS['Other']}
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
                    </div>
                    <CardContent className="p-2">
                      <p className="text-xs font-medium text-foreground line-clamp-1">
                        {entry.productName || entry.note || 'Unknown'}
                      </p>
                      <p className="text-sm font-bold text-accent">{fmt(entry.amount)}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* All items grid */}
            <div className="grid grid-cols-2 gap-3">
              {filteredEntries.map((entry) => (
                <Card key={entry.id} className="card-elevated card-hover border-border/50 overflow-hidden">
                  <div className="aspect-square bg-muted/30 relative flex items-center justify-center">
                    {entry.imageUrl ? (
                      <img
                        src={entry.imageUrl}
                        alt={entry.productName || entry.note || 'Unknown product'}
                        className="w-full h-full object-contain p-2"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="text-5xl" role="img" aria-label={entry.note || entry.category || 'item'}>
                        {entry.emoji || CATEGORY_ICONS[entry.category || 'Other'] || CATEGORY_ICONS['Other']}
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
                  </div>
                  <CardContent className="p-3 space-y-1">
                    <p className="text-sm font-medium text-foreground line-clamp-2 leading-tight">
                      {entry.productName || entry.note || 'Unknown product'}
                    </p>
                    <p className="text-lg font-bold text-primary tracking-tight">{fmt(entry.amount)}</p>
                    {hourlyWage > 0 && (
                      <p className="text-[10px] text-muted-foreground">{formatWorkHours(entry.amount / hourlyWage)} of work</p>
                    )}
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
                    <div className="flex items-center justify-end gap-0.5 pt-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:text-primary"
                        onClick={() => setSharingEntry(entry)}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:text-foreground"
                        onClick={() => setEditingEntry(entry)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeletingId(entry.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        ) : filteredEntries.length === 0 ? (
          <Card className="card-elevated border-border/50">
            <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-3">
              <Search className="h-12 w-12 text-muted-foreground/40" />
              <div>
                <p className="font-semibold text-foreground">No matching entries</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Try adjusting your search or filters.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredEntries.map((entry) => (
              <Card key={entry.id} className="card-elevated card-hover border-border/50 overflow-hidden">
                <div className="aspect-square bg-muted/30 relative flex items-center justify-center">
                  {entry.imageUrl ? (
                    <img
                      src={entry.imageUrl}
                      alt={entry.productName || entry.note || 'Unknown product'}
                      className="w-full h-full object-contain p-2"
                      loading="lazy"
                      decoding="async"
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
                </div>
                <CardContent className="p-3 space-y-1">
                  <p className="text-sm font-medium text-foreground line-clamp-2 leading-tight">
                    {entry.productName || entry.note || 'Unknown product'}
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
                  <div className="flex items-center justify-end gap-0.5 pt-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:text-primary"
                      onClick={() => setSharingEntry(entry)}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:text-foreground"
                      onClick={() => setEditingEntry(entry)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeletingId(entry.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <SharePreviewSheet
        open={!!sharingEntry}
        onClose={() => setSharingEntry(null)}
        entries={entries}
        entry={sharingEntry || undefined}
      />

      <EditEntryDialog
        entry={editingEntry}
        open={!!editingEntry}
        onOpenChange={(open) => { if (!open) setEditingEntry(null); }}
        onSave={handleEdit}
      />

      <AlertDialog open={!!deletingId} onOpenChange={(open) => { if (!open) setDeletingId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this entry from your collection. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingId && handleDelete(deletingId)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
