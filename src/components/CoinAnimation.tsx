import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  sourceRect: DOMRect;
  targetRect: DOMRect;
  onComplete: () => void;
}

interface Coin {
  id: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  delay: number;
}

export default function CoinAnimation({ sourceRect, targetRect, onComplete }: Props) {
  const [coins, setCoins] = useState<Coin[]>([]);

  useEffect(() => {
    const centerSourceX = sourceRect.left + sourceRect.width / 2;
    const centerSourceY = sourceRect.top + sourceRect.height / 2;
    const centerTargetX = targetRect.left + targetRect.width / 2;
    const centerTargetY = targetRect.top + targetRect.height / 2;

    const newCoins: Coin[] = Array.from({ length: 5 }, (_, i) => ({
      id: i,
      startX: centerSourceX + (Math.random() - 0.5) * 40,
      startY: centerSourceY + (Math.random() - 0.5) * 10,
      dx: centerTargetX - centerSourceX + (Math.random() - 0.5) * 20,
      dy: centerTargetY - centerSourceY + (Math.random() - 0.5) * 10,
      delay: i * 80,
    }));

    setCoins(newCoins);

    const timer = setTimeout(() => {
      onComplete();
    }, 1200);

    return () => clearTimeout(timer);
  }, [sourceRect, targetRect, onComplete]);

  if (coins.length === 0) return null;

  return createPortal(
    <div className="fixed inset-0 pointer-events-none z-[9999]">
      {coins.map((coin) => (
        <div
          key={coin.id}
          className="absolute"
          style={{
            left: coin.startX,
            top: coin.startY,
            animation: `coin-fly 0.7s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${coin.delay}ms forwards`,
            ['--coin-dx' as string]: `${coin.dx}px`,
            ['--coin-dy' as string]: `${coin.dy}px`,
          }}
        >
          <div className="w-7 h-7 rounded-full bg-accent flex items-center justify-center shadow-lg shadow-accent/30">
            <span className="text-white font-bold text-xs">$</span>
          </div>
        </div>
      ))}
    </div>,
    document.body
  );
}
