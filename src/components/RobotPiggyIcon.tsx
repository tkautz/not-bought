import React from 'react';
import { cn } from '@/lib/utils';

interface RobotPiggyIconProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const RobotPiggyIcon = React.forwardRef<HTMLDivElement, RobotPiggyIconProps>(
  ({ className, size = 'md' }, ref) => {
    const sizeClasses = {
      sm: 'h-10 w-10 rounded-xl',
      md: 'h-14 w-14 rounded-[1.25rem]',
      lg: 'h-20 w-20 rounded-2xl',
    };
    const svgSizes = {
      sm: 'h-7 w-7',
      md: 'h-11 w-11',
      lg: 'h-16 w-16',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'relative flex items-center justify-center border border-border/60 bg-gradient-to-br from-card to-secondary/50 shadow-sm transition-transform dark:from-primary/20 dark:to-muted dark:border-primary/30',
          sizeClasses[size],
          className,
        )}
        aria-hidden="true"
      >
        <div className="absolute inset-1 rounded-[inherit] bg-secondary/70 dark:bg-transparent" />
        <svg
          viewBox="0 0 64 64"
          className={cn('relative text-foreground', svgSizes[size])}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Antenna */}
          <line x1="32" y1="8" x2="32" y2="14" className="stroke-accent" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="6" r="3" className="fill-accent" />

          {/* Head - rounded rectangle */}
          <rect x="14" y="14" width="36" height="24" rx="10" className="fill-card stroke-border dark:fill-[hsl(165_20%_20%)] dark:stroke-primary/40" strokeWidth="2.5" />

          {/* Eyes - cute round with highlights */}
          <circle cx="24" cy="25" r="4" className="fill-foreground" />
          <circle cx="24" cy="23.5" r="1.5" className="fill-card dark:fill-foreground/20" />
          <circle cx="40" cy="25" r="4" className="fill-foreground" />
          <circle cx="40" cy="23.5" r="1.5" className="fill-card dark:fill-foreground/20" />

          {/* Smile */}
          <path d="M26 32 Q32 37 38 32" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" fill="none" />

          {/* Ears / side details */}
          <rect x="6" y="21" width="6" height="10" rx="3" className="fill-secondary stroke-border dark:fill-[hsl(160_15%_24%)] dark:stroke-primary/30" strokeWidth="1.5" />
          <rect x="52" y="21" width="6" height="10" rx="3" className="fill-secondary stroke-border dark:fill-[hsl(160_15%_24%)] dark:stroke-primary/30" strokeWidth="1.5" />

          {/* Body */}
          <rect x="18" y="38" width="28" height="12" rx="5" className="fill-card stroke-border dark:fill-[hsl(165_20%_20%)] dark:stroke-primary/40" strokeWidth="2" />

          {/* Coin slot on body */}
          <rect x="28" y="41" width="8" height="2.5" rx="1.25" className="fill-accent" />

          {/* Feet */}
          <rect x="20" y="50" width="8" height="5" rx="2.5" className="fill-secondary stroke-border dark:fill-[hsl(160_15%_24%)] dark:stroke-primary/30" strokeWidth="1.5" />
          <rect x="36" y="50" width="8" height="5" rx="2.5" className="fill-secondary stroke-border dark:fill-[hsl(160_15%_24%)] dark:stroke-primary/30" strokeWidth="1.5" />

          {/* Dollar coin badge */}
          <circle cx="52" cy="48" r="8" className="fill-primary" />
          <text x="52" y="52" textAnchor="middle" className="fill-primary-foreground" fontSize="11" fontWeight="bold" fontFamily="sans-serif">$</text>
        </svg>
      </div>
    );
  }
);

RobotPiggyIcon.displayName = 'RobotPiggyIcon';

export default RobotPiggyIcon;
