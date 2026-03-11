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

    return (
      <div
        ref={ref}
        className={cn(
          'relative flex items-center justify-center overflow-hidden shadow-sm transition-transform',
          sizeClasses[size],
          className,
        )}
        aria-hidden="true"
      >
        <img
          src="/logo.png"
          alt=""
          className="h-[85%] w-[85%] object-contain"
          draggable={false}
        />
      </div>
    );
  }
);

RobotPiggyIcon.displayName = 'RobotPiggyIcon';

export default RobotPiggyIcon;
