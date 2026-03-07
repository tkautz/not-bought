import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Coins, TrendingUp, Target } from 'lucide-react';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';

const ONBOARDING_KEY = 'notbought-onboarding-complete';

const steps = [
  {
    icon: Coins,
    title: 'Track what you didn\'t buy',
    description: 'Every time you resist a temptation, log it here. Add the amount, a note, and optionally paste a product link.',
  },
  {
    icon: TrendingUp,
    title: 'Watch your savings grow',
    description: 'See daily, weekly, and monthly totals. Your savings chart updates in real time as you log more wins.',
  },
  {
    icon: Target,
    title: 'Project your future wealth',
    description: 'See what your savings could become if invested. Set a goal and track your progress toward it.',
  },
];

export function hasCompletedOnboarding(): boolean {
  return localStorage.getItem(ONBOARDING_KEY) === 'true';
}

interface Props {
  onComplete: () => void;
}

export default function OnboardingOverlay({ onComplete }: Props) {
  const [step, setStep] = useState(0);

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      localStorage.setItem(ONBOARDING_KEY, 'true');
      onComplete();
    }
  };

  const handleSkip = () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    onComplete();
  };

  const current = steps[step];
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm flex items-center justify-center p-6">
      <Card className="max-w-sm w-full card-elevated border-primary/20">
        <CardContent className="pt-8 pb-6 px-6 flex flex-col items-center text-center gap-5">
          <RobotPiggyIcon className="h-16 w-16" />

          <div className="flex items-center justify-center h-12 w-12 rounded-2xl bg-primary/10">
            <Icon className="h-6 w-6 text-primary" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">{current.title}</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {current.description}
            </p>
          </div>

          {/* Step indicators */}
          <div className="flex gap-1.5">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/30'
                }`}
              />
            ))}
          </div>

          <div className="flex gap-3 w-full">
            <Button variant="ghost" onClick={handleSkip} className="flex-1">
              Skip
            </Button>
            <Button onClick={handleNext} className="flex-1 gradient-primary">
              {step < steps.length - 1 ? 'Next' : 'Get Started'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
