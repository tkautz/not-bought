import { useState, useRef, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Coins, Link, Loader2, X, ExternalLink } from 'lucide-react';
import { CATEGORIES, SavingsEntry } from '@/lib/types';
import { getUniqueNotes } from '@/lib/storage';
import { isProductUrl, isAmazonUrl, extractAsin, getAsinImageUrl, fetchProductInfo } from '@/lib/product';
import { toast } from 'sonner';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';

interface Props {
  onSave: (entry: SavingsEntry, buttonRect?: DOMRect) => void;
}

export default function QuickSaveForm({ onSave }: Props) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [productImage, setProductImage] = useState<string | null>(null);
  const [camelUrl, setCamelUrl] = useState<string | null>(null);
  const [priceChartUrl, setPriceChartUrl] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const noteInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);

  const previousNotes = useMemo(() => getUniqueNotes(), []);

  const filteredSuggestions = useMemo(() => {
    if (!note.trim()) return [];
    const query = note.toLowerCase();
    return previousNotes.filter((n) =>
      n.note.toLowerCase().includes(query)
    ).slice(0, 5);
  }, [note, previousNotes]);

  const handleSelectSuggestion = (suggestion: { note: string; category?: string }) => {
    setNote(suggestion.note);
    if (suggestion.category && !category) {
      setCategory(suggestion.category);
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

  const handleUrlPaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text').trim();
    if (!pastedText) return;

    e.preventDefault();
    setProductUrl(pastedText);

    if (!isProductUrl(pastedText)) return;

    // Amazon fast image: show immediately before any fetch
    if (isAmazonUrl(pastedText)) {
      const asin = extractAsin(pastedText);
      if (asin) {
        setProductImage(getAsinImageUrl(asin));
      }
    }

    setFetching(true);
    try {
      const product = await fetchProductInfo(pastedText);
      if (product) {
        if (product.sourceUrl) setProductUrl(product.sourceUrl);
        if (product.price) setAmount(String(product.price));
        if (product.name && product.name !== 'Product' && product.name !== 'Amazon Product') {
          setNote(product.name);
        }
        if (product.imageUrl) setProductImage(product.imageUrl);
        if (product.camelCamelCamelUrl) setCamelUrl(product.camelCamelCamelUrl);
        if (product.priceHistoryChartUrl) setPriceChartUrl(product.priceHistoryChartUrl);
        if (!category) setCategory('Shopping');

        if ((product.name === 'Amazon Product' || product.name === 'Product') && !product.price) {
          toast.info('Got product image. Enter name and price manually.');
        } else {
          toast.success('Product info loaded!');
        }
      } else {
        toast.warning('Could not fetch product info. Please enter details manually.');
      }
    } catch {
      toast.warning('Could not fetch product info. Please enter details manually.');
    } finally {
      setFetching(false);
    }
  };

  const clearProduct = () => {
    setProductUrl('');
    setProductImage(null);
    setCamelUrl(null);
    setPriceChartUrl(null);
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
      camelCamelCamelUrl: camelUrl || undefined,
      priceHistoryChartUrl: priceChartUrl || undefined,
    }, buttonRect);
    setAmount('');
    setNote('');
    setCategory('');
    setProductUrl('');
    setProductImage(null);
    setCamelUrl(null);
    setPriceChartUrl(null);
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
        <div className="relative">
          <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Paste product link (optional)"
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
            onPaste={handleUrlPaste}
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
        {productImage && (
          <div className="flex items-center gap-3 p-2 bg-muted/30 rounded-lg">
            <img src={productImage} alt="" className="w-12 h-12 object-contain rounded" />
            <span className="text-xs text-muted-foreground truncate flex-1">Product image captured</span>
          </div>
        )}
        {priceChartUrl && (
          <div className="space-y-1.5">
            <div className="rounded-lg overflow-hidden border border-border/50 bg-white">
              <img
                src={priceChartUrl}
                alt="Price history"
                className="w-full h-auto"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] text-muted-foreground">
                Price history via CamelCamelCamel
              </span>
              {camelUrl && (
                <a
                  href={camelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-primary hover:underline flex items-center gap-1"
                >
                  View full history
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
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
        <div className="relative">
          <Input
            ref={noteInputRef}
            placeholder="What were you tempted by? (optional)"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setShowSuggestions(true);
              setSelectedIndex(-1);
            }}
            onFocus={() => setShowSuggestions(true)}
            onKeyDown={handleNoteKeyDown}
            className="h-10"
            autoComplete="off"
          />
          {showSuggestions && filteredSuggestions.length > 0 && (
            <div
              ref={suggestionsRef}
              className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
            >
              {filteredSuggestions.map((s, i) => (
                <button
                  key={s.note}
                  type="button"
                  className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-accent/10 transition-colors ${
                    i === selectedIndex ? 'bg-accent/10' : ''
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectSuggestion(s);
                  }}
                >
                  <span className="text-foreground">{s.note}</span>
                  {s.category && (
                    <span className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                      {s.category}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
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
