import { useLocation, useNavigate } from 'react-router-dom';
import { Home, Settings, ShoppingBag, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

const tabs = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/collection', label: 'Collection', icon: ShoppingBag },
  { path: '/goal', label: 'Goal', icon: Target },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-md border-t border-border/50">
      <div className="max-w-md sm:max-w-xl mx-auto flex items-center justify-around h-14">
        {tabs.map(({ path, label, icon: Icon }) => {
          const active = location.pathname === path;
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 px-4 py-1.5 rounded-lg transition-all duration-200',
                active
                  ? 'text-primary bg-primary/20'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className={cn('h-5 w-5', active && 'stroke-[2.5px]')} />
              <span className={cn('text-[10px]', active ? 'font-semibold' : 'font-medium')}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
