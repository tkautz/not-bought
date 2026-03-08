import { useState, useEffect, useRef } from 'react';
import { SavingsEntry, CATEGORIES } from '@/lib/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ImagePlus, X } from 'lucide-react';
import { compressImage } from '@/lib/image-utils';
import { toast } from 'sonner';

interface Props {
  entry: SavingsEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, updates: Partial<Omit<SavingsEntry, 'id' | 'createdAt'>>) => void;
}

export default function EditEntryDialog({ entry, open, onOpenChange, onSave }: Props) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (entry && open) {
      setAmount(String(entry.amount));
      setNote(entry.note || '');
      setCategory(entry.category || '');
      setImageUrl(entry.imageUrl);
    }
  }, [entry, open]);

  const handleImageFile = async (file: File | Blob) => {
    try {
      const dataUrl = await compressImage(file);
      setImageUrl(dataUrl);
      toast.success('Image updated!');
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
    const parsed = parseFloat(amount);
    if (!parsed || parsed <= 0 || !entry) return;
    onSave(entry.id, {
      amount: parsed,
      note: note.trim() || undefined,
      category: category || undefined,
      imageUrl,
      productUrl: entry.productUrl,
      productName: entry.productName,
      emoji: entry.emoji,
    });
    onOpenChange(false);
  };

  if (!entry) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Edit Entry</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {imageUrl && (
            <div className="flex items-center gap-3 p-2 bg-muted/30 rounded-lg">
              <img src={imageUrl} alt="" className="w-12 h-12 object-contain rounded" />
              <span className="text-xs text-muted-foreground truncate flex-1">Product image</span>
              <button
                type="button"
                onClick={() => setImageUrl(undefined)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs"
            >
              <ImagePlus className="h-3.5 w-3.5 mr-1.5" />
              {imageUrl ? 'Change image' : 'Add image'}
            </Button>
          </div>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
            <Input
              type="number"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="pl-7 text-lg h-12 font-semibold"
            />
          </div>
          <Input
            placeholder="What were you tempted by? (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-10"
          />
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
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!amount || parseFloat(amount) <= 0}
            className="gradient-primary"
          >
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
