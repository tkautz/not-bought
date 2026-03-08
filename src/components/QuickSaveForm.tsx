import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Coins, Link, Loader2, X, ImagePlus } from 'lucide-react';
import { CATEGORIES, SavingsEntry } from '@/lib/types';
import { getUniqueNotes, getSettings } from '@/lib/storage';
import { searchCommonItems } from '@/lib/commonItems';
import { isProductUrl, isAmazonUrl, extractAsin, getAsinImageUrl, fetchProductInfo, PLACEHOLDER_NAMES } from '@/lib/product';
import { compressImage } from '@/lib/image-utils';
import { toast } from 'sonner';
import { debounce } from '@/lib/utils';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import { getCurrencySymbol } from '@/lib/currency';
import { getWorkHoursText } from '@/lib/rewards';

interface Props {
  onSave: (entry: SavingsEntry, buttonRect?: DOMRect) => void;
}

export default function QuickSaveForm({ onSave }: Props) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('');
  const [emoji, setEmoji] = useState<string | undefined>(undefined);
  const [productUrl, setProductUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [productImage, setProductImage] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const noteInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previousNotes = useMemo(() => getUniqueNotes(), []);

  type Suggestion = { note: string; category?: string; emoji?: string; source: 'history' | 'common' };

  const filteredSuggestions = useMemo((): Suggestion[] => {
    if (!note.trim()) return [];
    const query = note.toLowerCase();

    // History matches first (max 3)
    const historyResults: Suggestion[] = previousNotes
      .filter((n) => n.note.toLowerCase().includes(query))
      .slice(0, 3)
      .map((n) => ({ ...n, source: 'history' as const }));

    // Common items fill remaining (up to 7 total), deduped against history
    const historyNotes = new Set(historyResults.map((h) => h.note.toLowerCase()));
    const remaining = 7 - historyResults.length;
    const commonResults: Suggestion[] = searchCommonItems(query, remaining + 5)
      .filter((item) => !historyNotes.has(item.name.toLowerCase()))
      .slice(0, remaining)
      .map((item) => ({
        note: item.name,
        category: item.category,
        emoji: item.emoji,
        source: 'common' as const,
      }));

    return [...historyResults, ...commonResults];
  }, [note, previousNotes]);

  const handleSelectSuggestion = (suggestion: Suggestion) => {
    setNote(suggestion.note);
    if (suggestion.category && !category) {
      setCategory(suggestion.category);
    }
    if (suggestion.emoji) {
      setEmoji(suggestion.emoji);
    }
    setShowSuggestions(false);
    setSelectedIndex(-1);
  };

  const handleNoteKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || filteredSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, filteredSuggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(filteredSuggestions[selectedIndex]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        noteInputRef.current &&
        !noteInputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Track whether the last URL change came from a paste (to skip debounce fetch)
  const pastedRef = useRef(false);
  // Track latest URL to avoid stale fetch responses overwriting state
  const latestUrlRef = useRef('');
  // Refs for current note/category so handleFetchProduct stays stable
  const noteRef = useRef(note);
  noteRef.current = note;
  const categoryRef = useRef(category);
  categoryRef.current = category;

  const handleFetchProduct = useCallback(async (url: string) => {
    if (!isProductUrl(url)) return;

    // Amazon fast image: show immediately before any fetch
    if (isAmazonUrl(url)) {
      const asin = extractAsin(url);
      if (asin) {
        setProductImage(getAsinImageUrl(asin));
      }
    }

    latestUrlRef.current = url;
    setFetching(true);
    try {
      const product = await fetchProductInfo(url);
      // Ignore stale responses
      if (latestUrlRef.current !== url) return;

      if (product) {
        if (product.sourceUrl) setProductUrl(product.sourceUrl);
        if (product.price != null) setAmount(String(product.price));
        const hasRealName = product.name && !PLACEHOLDER_NAMES.has(product.name);
        if (hasRealName) {
          setNote(product.name);
        } else if (!noteRef.current) {
          setNote('Unknown product');
        }
        if (product.imageUrl) setProductImage(product.imageUrl);
        if (!categoryRef.current) setCategory('Shopping');

        if (hasRealName && product.price != null) {
          toast.success('Product info loaded!');
        } else if (hasRealName && product.price == null) {
          toast.info('Price unavailable; enter manually.');
        } else if (product.imageUrl) {
          toast.warning('Could not fetch product info \u2014 enter name and price manually.');
        } else {
          toast.warning('Could not fetch product info \u2014 enter name and price manually.');
        }
      } else {
        toast.warning('Could not fetch product info \u2014 enter name and price manually.');
      }
    } catch {
      if (latestUrlRef.current === url) {
        toast.warning('Could not fetch product info \u2014 enter name and price manually.');
      }
    } finally {
      if (latestUrlRef.current === url) {
        setFetching(false);
      }
    }
  }, []);

  // Debounced fetch for typed URLs
  const debouncedFetch = useMemo(
    () => debounce((url: string) => handleFetchProduct(url), 500),
    [handleFetchProduct],
  );

  // Watch productUrl changes and trigger debounced fetch for typed input
  useEffect(() => {
    if (pastedRef.current) {
      pastedRef.current = false;
      return;
    }
    const url = productUrl.trim();
    if (url && isProductUrl(url)) {
      debouncedFetch(url);
    }
    return () => debouncedFetch.cancel();
  }, [productUrl, debouncedFetch]);

  const handleUrlPaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    // Check for image data in clipboard first
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          handleImageFile(file);
          return;
        }
      }
    }

    // Otherwise handle as URL paste
    const pastedText = e.clipboardData.getData('text').trim();
    if (!pastedText) return;

    e.preventDefault();
    pastedRef.current = true;
    setProductUrl(pastedText);

    await handleFetchProduct(pastedText);
  };

  const handleUrlBlur = () => {
    const url = productUrl.trim();
    if (url && isProductUrl(url) && !fetching) {
      debouncedFetch.cancel();
      handleFetchProduct(url);
    }
  };

  const clearProduct = () => {
    setProductUrl('');
    setProductImage(null);
  };

  const handleImageFile = async (file: File | Blob) => {
    try {
      const dataUrl = await compressImage(file);
      setProductImage(dataUrl);
      if (!category) setCategory('Shopping');
      toast.success('Image added!');
    } catch {
      toast.warning('Could not process image.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
    // Reset so the same file can be re-selected
    e.target.value = '';
  };

  const handleSave = () => {
    const parsed = parseFloat(amount);
    if (!parsed || parsed <= 0) return;
    const buttonRect = saveButtonRef.current?.getBoundingClientRect();
    onSave({
      id: crypto.randomUUID(),
      amount: parsed,
      note: note.trim() || undefined,
      category: category || undefined,
      createdAt: new Date().toISOString(),
      imageUrl: productImage || undefined,
      productUrl: productUrl.trim() || undefined,
      productName: productUrl.trim() ? (note.trim() || undefined) : undefined,
      emoji: emoji || undefined,
    }, buttonRect);
    setAmount('');
    setNote('');
    setCategory('');
    setEmoji(undefined);
    setProductUrl('');
    setProductImage(null);
  };

  return (
    <Card className="savings-glow card-elevated border-primary/15">
      <CardContent className="pt-6 space-y-3">
        <div className="mb-1 flex items-center gap-3">
          <RobotPiggyIcon className="h-11 w-11 rounded-2xl" size="sm" />
          <div>
            <span className="block font-semibold text-foreground">I just didn't buy...</span>
            <span className="text-xs text-muted-foreground">One tiny decision, one bigger savings total.</span>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Paste product link or image (optional)"
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              onPaste={handleUrlPaste}
              onBlur={handleUrlBlur}
              className="pl-9 pr-9 h-10 text-sm"
              disabled={fetching}
            />
            {fetching && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-spin" />
            )}
            {!fetching && productUrl && (
              <button
                type="button"
                onClick={clearProduct}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center h-10 w-10 rounded-md border border-input bg-background text-muted-foreground hover:text-foreground hover:bg-accent/10 transition-colors shrink-0"
            title="Upload product image"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
        </div>
        {productImage && (
          <div className="flex items-center gap-3 p-2 bg-muted/30 rounded-lg">
            <img src={productImage} alt="" className="w-12 h-12 object-contain rounded" />
            <span className="text-xs text-muted-foreground truncate flex-1">Product image captured</span>
            <button
              type="button"
              onClick={() => setProductImage(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">{getCurrencySymbol(getSettings().currency)}</span>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="pl-7 text-lg h-12 font-semibold"
            autoFocus
          />
        </div>
        {amount && parseFloat(amount) > 0 && (() => {
          const hoursText = getWorkHoursText(parseFloat(amount));
          return hoursText ? (
            <p className="text-xs text-muted-foreground -mt-1 ml-1">{hoursText}</p>
          ) : null;
        })()}
        <div className="relative">
          <Input
            ref={noteInputRef}
            placeholder="What were you tempted by? (optional)"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setEmoji(undefined);
              setShowSuggestions(true);
              setSelectedIndex(-1);
            }}
            onFocus={() => setShowSuggestions(true)}
            onKeyDown={handleNoteKeyDown}
            className="h-10"
            autoComplete="off"
          />
          {showSuggestions && filteredSuggestions.length > 0 && (() => {
            const historyItems = filteredSuggestions.filter((s) => s.source === 'history');
            const commonItems = filteredSuggestions.filter((s) => s.source === 'common');
            let flatIndex = 0;
            return (
              <div
                ref={suggestionsRef}
                className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
              >
                {historyItems.length > 0 && (
                  <div className="px-3 py-1 text-[10px] font-medium text-muted-foreground uppercase tracking-wider bg-muted/30">
                    Recent
                  </div>
                )}
                {historyItems.map((s) => {
                  const idx = flatIndex++;
                  return (
                    <button
                      key={`h-${s.note}`}
                      type="button"
                      className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-accent/10 transition-colors ${
                        idx === selectedIndex ? 'bg-accent/10' : ''
                      }`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSuggestion(s);
                      }}
                    >
                      <span className="flex items-center gap-2 text-foreground min-w-0">
                        {s.emoji && <span className="shrink-0">{s.emoji}</span>}
                        <span className="truncate">{s.note}</span>
                      </span>
                      {s.category && (
                        <span className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded shrink-0 ml-2">
                          {s.category}
                        </span>
                      )}
                    </button>
                  );
                })}
                {commonItems.length > 0 && (
                  <div className={`px-3 py-1 text-[10px] font-medium text-muted-foreground uppercase tracking-wider bg-muted/30 ${historyItems.length > 0 ? 'border-t border-border/30' : ''}`}>
                    Popular
                  </div>
                )}
                {commonItems.map((s) => {
                  const idx = flatIndex++;
                  return (
                    <button
                      key={`c-${s.note}`}
                      type="button"
                      className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-accent/10 transition-colors ${
                        idx === selectedIndex ? 'bg-accent/10' : ''
                      }`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSuggestion(s);
                      }}
                    >
                      <span className="flex items-center gap-2 text-foreground min-w-0">
                        <span className="shrink-0">{s.emoji}</span>
                        <span className="truncate">{s.note}</span>
                      </span>
                      <span className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded shrink-0 ml-2">
                        {s.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Category (optional)" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          ref={saveButtonRef}
          onClick={handleSave}
          disabled={!amount || parseFloat(amount) <= 0}
          className={`w-full h-12 text-base font-semibold gradient-primary hover:opacity-90 ${amount && parseFloat(amount) > 0 ? 'animate-gentle-pulse' : ''}`}
        >
          <Coins className="h-4 w-4 mr-2" />
          Save it!
        </Button>
      </CardContent>
    </Card>
  );
}
