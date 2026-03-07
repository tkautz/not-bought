import html2canvas from 'html2canvas';
import { toast } from 'sonner';

export async function renderCardToBlob(element: HTMLElement): Promise<Blob> {
  const canvas = await html2canvas(element, {
    backgroundColor: null,
    scale: 2,
    useCORS: true,
    logging: false,
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to create image'));
    }, 'image/png');
  });
}

export async function shareCardAsImage(element: HTMLElement): Promise<void> {
  const blob = await renderCardToBlob(element);
  const file = new File([blob], 'notbought-share.png', { type: 'image/png' });

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'NotBought',
        text: "I'm saving money by not buying things I don't need!",
      });
      return;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
  }

  // Fallback: copy to clipboard or download
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob }),
    ]);
    toast.success('Image copied to clipboard!');
  } catch {
    // If clipboard fails, trigger download
    await downloadCardAsImage(element);
  }
}

export async function downloadCardAsImage(element: HTMLElement): Promise<void> {
  const blob = await renderCardToBlob(element);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `notbought-${Date.now()}.png`;
  a.click();
  URL.revokeObjectURL(url);
}
