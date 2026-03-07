import { toast } from 'sonner';

export async function shareMilestone(totalSaved: number, entryCount: number): Promise<void> {
  const formattedTotal = totalSaved.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  const text = `I've saved ${formattedTotal} by saying no to ${entryCount} thing${entryCount !== 1 ? 's' : ''} with NotBought!`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'NotBought', text });
    } catch (err) {
      // User cancelled the share sheet — not an error
      if (err instanceof Error && err.name === 'AbortError') return;
      await copyFallback(text);
    }
  } else {
    await copyFallback(text);
  }
}

async function copyFallback(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard!');
  } catch {
    toast.error('Could not share — try copying manually.');
  }
}
