import { cn } from '@/lib/utils';

interface RobotPiggyIconProps {
  className?: string;
}

export default function RobotPiggyIcon({ className }: RobotPiggyIconProps) {
  return (
    <div
      className={cn(
        'relative flex h-14 w-14 items-center justify-center rounded-[1.25rem] border border-border bg-card shadow-sm',
        className,
      )}
      aria-hidden="true"
    >
      <div className="absolute inset-1 rounded-[1rem] bg-secondary/70" />
      <svg viewBox="0 0 64 64" className="relative h-11 w-11 text-foreground" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="14" width="32" height="26" rx="8" className="fill-card stroke-border" strokeWidth="2.5" />
        <circle cx="26" cy="26" r="2.5" className="fill-foreground" />
        <circle cx="38" cy="26" r="2.5" className="fill-foreground" />
        <path d="M27 33H37" className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
        <path d="M22 14L18 10" className="stroke-accent" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M42 14L46 10" className="stroke-accent" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M48 24H54L50 29" className="stroke-border" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M20 40V46" className="stroke-border" strokeWidth="3" strokeLinecap="round" />
        <path d="M31 40V46" className="stroke-border" strokeWidth="3" strokeLinecap="round" />
        <path d="M42 40V46" className="stroke-border" strokeWidth="3" strokeLinecap="round" />
        <circle cx="45" cy="45" r="9" className="fill-primary stroke-primary" strokeWidth="2" />
        <path d="M45 40V50" className="stroke-primary-foreground" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M40 45H50" className="stroke-primary-foreground" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
