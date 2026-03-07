import { useRef, useState } from 'react';
import { SavingsEntry } from '@/lib/types';
import { ItemShareCard, StatsShareCard } from './ShareCard';
import { Button } from '@/components/ui/button';
import { Share2, Download, X } from 'lucide-react';
import { toast } from 'sonner';
import { shareCardAsImage, downloadCardAsImage } from '@/lib/share-card-renderer';

interface Props {
  open: boolean;
  onClose: () => void;
  entries: SavingsEntry[];
  entry?: SavingsEntry; // if set, show item card; otherwise show stats card
}

export default function SharePreviewSheet({ open, onClose, entries, entry }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);

  if (!open) return null;

  const handleShare = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      await shareCardAsImage(cardRef.current);
    } catch {
      toast.error('Could not share. Try downloading instead.');
    } finally {
      setSharing(false);
    }
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      await downloadCardAsImage(cardRef.current);
      toast.success('Image saved!');
    } catch {
      toast.error('Could not download image.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <div className="relative bg-card rounded-t-2xl w-full max-w-md p-4 pb-8 space-y-4 animate-slide-up">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Share Your Win</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Card preview */}
        <div className="flex justify-center overflow-hidden rounded-xl">
          <div className="transform scale-[0.85] origin-top">
            {entry ? (
              <ItemShareCard ref={cardRef} entry={entry} entries={entries} />
            ) : (
              <StatsShareCard ref={cardRef} entries={entries} />
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={handleDownload}
            disabled={sharing}
          >
            <Download className="h-4 w-4 mr-2" />
            Save Image
          </Button>
          <Button
            className="flex-1 gradient-primary"
            onClick={handleShare}
            disabled={sharing}
          >
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </Button>
        </div>
      </div>
    </div>
  );
}
