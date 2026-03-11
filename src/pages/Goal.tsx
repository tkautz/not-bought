import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PersonalGoal, CompletedGoal } from '@/lib/types';
import { getGoal, saveGoal, clearGoal, getCompletedGoals } from '@/lib/storage';
import { isProductUrl, isAmazonUrl, extractAsin, getAsinImageUrl, fetchProductInfo, PLACEHOLDER_NAMES } from '@/lib/product';
import { compressImage } from '@/lib/image-utils';
import { debounce } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Target, Link, Loader2, X, ImagePlus, Trash2, CheckCircle2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import { formatCurrency } from '@/lib/currency';

export default function Goal() {
  const navigate = useNavigate();
  const existing = getGoal();
  const [completedGoals] = useState<CompletedGoal[]>(() => getCompletedGoals());

  const [title, setTitle] = useState(existing?.title ?? '');
  const [targetAmount, setTargetAmount] = useState(existing?.targetAmount ? String(existing.targetAmount) : '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [productUrl, setProductUrl] = useState(existing?.productUrl ?? '');
  const [goalImage, setGoalImage] = useState<string | null>(existing?.imageUrl ?? null);
  const [fetching, setFetching] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pastedRef = useRef(false);
  const latestUrlRef = useRef('');
  const titleRef = useRef(title);
  titleRef.current = title;
  const targetAmountRef = useRef(targetAmount);
  targetAmountRef.current = targetAmount;

  const handleFetchProduct = useCallback(async (url: string) => {
    if (!isProductUrl(url)) return;

    if (isAmazonUrl(url)) {
      const asin = extractAsin(url);
      if (asin) {
        setGoalImage(getAsinImageUrl(asin));
      }
    }

    latestUrlRef.current = url;
    setFetching(true);
    try {
      const product = await fetchProductInfo(url);
      if (latestUrlRef.current !== url) return;

      if (product) {
        if (product.sourceUrl) setProductUrl(product.sourceUrl);
        const hasRealName = product.name && !PLACEHOLDER_NAMES.has(product.name);
        if (hasRealName && !titleRef.current) {
          setTitle(product.name);
        }
        if (product.price != null && !targetAmountRef.current) {
          setTargetAmount(String(product.price));
        }
        if (product.imageUrl) setGoalImage(product.imageUrl);

        if (hasRealName && product.price != null) {
          toast.success('Product info loaded!');
        } else if (hasRealName) {
          toast.info('Price unavailable — enter manually.');
        } else if (product.imageUrl) {
          toast.warning('Could not fetch product info — enter name and price manually.');
        } else {
          toast.warning('Could not fetch product info — enter name and price manually.');
        }
      } else {
        toast.warning('Could not fetch product info — enter name and price manually.');
      }
    } catch {
      if (latestUrlRef.current === url) {
        toast.warning('Could not fetch product info — enter name and price manually.');
      }
    } finally {
      if (latestUrlRef.current === url) {
        setFetching(false);
      }
    }
  }, []);

  const debouncedFetch = useMemo(
    () => debounce((url: string) => handleFetchProduct(url), 500),
    [handleFetchProduct],
  );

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

  const handleImageFile = async (file: File | Blob) => {
    try {
      const dataUrl = await compressImage(file);
      setGoalImage(dataUrl);
      toast.success('Image added!');
    } catch {
      toast.warning('Could not process image.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
    e.target.value = '';
  };

  const handleSave = () => {
    const parsed = parseFloat(targetAmount);
    if (!title.trim()) {
      toast.warning('Please enter a goal title.');
      return;
    }
    if (!parsed || parsed <= 0) {
      toast.warning('Please enter a target amount greater than $0.');
      return;
    }
    const goal: PersonalGoal = {
      title: title.trim(),
      targetAmount: parsed,
      description: description.trim() || undefined,
      imageUrl: goalImage || undefined,
      productUrl: productUrl.trim() || undefined,
      productName: productUrl.trim() ? (title.trim() || undefined) : undefined,
    };
    saveGoal(goal);
    toast.success('Goal saved! Keep not buying things.');
    navigate('/');
  };

  const handleClear = () => {
    clearGoal();
    setTitle('');
    setTargetAmount('');
    setDescription('');
    setProductUrl('');
    setGoalImage(null);
    toast('Goal cleared.');
  };

  const isValid = title.trim() && parseFloat(targetAmount) > 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md sm:max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-24">
        <header className="flex items-center gap-3 pt-2 pb-1">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <RobotPiggyIcon size="sm" />
            <h1 className="text-2xl font-bold text-foreground tracking-tight">My Goal</h1>
          </div>
        </header>

        {/* Goal Details */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              <CardTitle className="text-base font-semibold">What are you saving for?</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm">Goal title</Label>
              <Input
                placeholder="e.g. New MacBook Pro, Trip to Japan..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">Target amount</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
                <Input
                  type="number"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="pl-7 h-10"
                  min={0}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input
                placeholder="Why does this matter to you?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Product Link & Image */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-accent" />
              <CardTitle className="text-base font-semibold">Visualize your goal</CardTitle>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Paste a product link to auto-fill price and image, or upload your own photo.
            </p>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Paste product link (optional)"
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
                    onClick={() => setProductUrl('')}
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
                title="Upload an image"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
            </div>

            {goalImage && (
              <div className="relative rounded-xl overflow-hidden bg-muted/20 border border-border/40">
                <img
                  src={goalImage}
                  alt={title || 'Goal image'}
                  className="w-full aspect-video object-contain"
                />
                <button
                  type="button"
                  onClick={() => setGoalImage(null)}
                  className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm text-foreground rounded-full p-1 hover:bg-background transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Save button */}
        <Button
          onClick={handleSave}
          disabled={!isValid}
          className="w-full h-12 text-base font-semibold gradient-primary hover:opacity-90"
        >
          <Target className="h-4 w-4 mr-2" />
          Save Goal
        </Button>

        {/* Clear goal — only shown if a goal exists */}
        {existing && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="w-full text-destructive border-destructive/30 hover:bg-destructive/5">
                <Trash2 className="h-4 w-4 mr-2" />
                Clear Goal
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear your goal?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will remove your saved goal and progress display from the home screen.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleClear}>Yes, clear it</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {/* Completed Goals */}
        {completedGoals.length > 0 && (
          <Card className="border-border/50 card-elevated">
            <CardHeader className="pb-2 px-4 pt-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <CardTitle className="text-base font-semibold">Completed Goals</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-3">
              {completedGoals.map((cg, i) => (
                <div key={i} className="flex gap-3 items-start py-2 border-b border-border/30 last:border-0 last:pb-0">
                  {cg.imageUrl && (
                    <img
                      src={cg.imageUrl}
                      alt={cg.title}
                      className="w-14 h-14 rounded-lg object-cover shrink-0 bg-muted/20"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <p className="text-sm font-semibold text-foreground truncate">{cg.title}</p>
                      <span className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Done
                      </span>
                    </div>
                    {cg.description && (
                      <p className="text-xs text-muted-foreground line-clamp-1 mb-1">{cg.description}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Saved{' '}
                      <span className="font-semibold text-foreground">{formatCurrency(cg.amountSaved)}</span>
                      {' '}of {formatCurrency(cg.targetAmount)}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {new Date(cg.completedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
