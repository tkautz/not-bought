import { useEffect, useState } from 'react';

interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  rotation: number;
  scale: number;
  delay: number;
}

const COLORS = [
  'hsl(162, 63%, 38%)', // primary green
  'hsl(24, 90%, 56%)',  // accent orange
  'hsl(45, 93%, 58%)',  // gold
  'hsl(280, 55%, 58%)', // purple
  'hsl(200, 70%, 50%)', // blue
  'hsl(340, 65%, 55%)', // pink
];

interface Props {
  onComplete?: () => void;
  message?: string;
  icon?: string;
}

export default function ConfettiCelebration({ onComplete, message, icon }: Props) {
  const [particles] = useState<Particle[]>(() =>
    Array.from({ length: 60 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: -10 - Math.random() * 20,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * 360,
      scale: 0.5 + Math.random() * 1,
      delay: Math.random() * 0.5,
    }))
  );

  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 3000);
    return () => clearTimeout(timer);
  }, [onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none overflow-hidden">
      {/* Confetti particles */}
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute animate-confetti-fall"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            animationDelay: `${p.delay}s`,
            '--confetti-x-drift': `${(Math.random() - 0.5) * 60}px`,
          } as React.CSSProperties}
        >
          <div
            className="w-2.5 h-2.5 rounded-sm"
            style={{
              backgroundColor: p.color,
              transform: `rotate(${p.rotation}deg) scale(${p.scale})`,
            }}
          />
        </div>
      ))}

      {/* Center message */}
      {message && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="animate-celebration-pop bg-card/95 backdrop-blur-md rounded-2xl px-8 py-6 shadow-2xl border border-primary/20 text-center max-w-xs mx-4">
            {icon && <span className="text-5xl block mb-2">{icon}</span>}
            <p className="text-lg font-bold text-foreground font-heading">{message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
