import { useState, useCallback, useRef } from 'react';
import { SavingsEntry } from '@/lib/types';
import { getEntries, addEntry, deleteEntry, updateEntry, getGoal, clearGoal, addCompletedGoal } from '@/lib/storage';
import { milestoneMessage, totalSaved, currentStreak } from '@/lib/savings';
import QuickSaveForm from '@/components/QuickSaveForm';
import SummaryCards from '@/components/SummaryCards';
import SavingsChart from '@/components/SavingsChart';
import RecentEntries from '@/components/RecentEntries';
import ProjectionCard from '@/components/ProjectionCard';
import ProjectionChart from '@/components/ProjectionChart';

import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import CoinAnimation from '@/components/CoinAnimation';
import GoalCard from '@/components/GoalCard';
import EditEntryDialog from '@/components/EditEntryDialog';
import OnboardingOverlay, { hasCompletedOnboarding } from '@/components/OnboardingOverlay';
import ConfettiCelebration from '@/components/ConfettiCelebration';
import WeeklyRecap from '@/components/WeeklyRecap';
import SharePreviewSheet from '@/components/SharePreviewSheet';
import { toast } from 'sonner';
import { shareMilestone } from '@/lib/share';
import { vibrateSuccess, vibrateDelete, vibrateMilestone } from '@/lib/haptics';
import { checkNewAchievements } from '@/lib/achievements';
import { processRecurringItems } from '@/lib/recurring';
import { scheduleReminder } from '@/lib/notifications';
import { useNavigate } from 'react-router-dom';
import { getRewardMessage } from '@/lib/rewards';
import { getEquivalence } from '@/lib/equivalences';
import { checkTierUp, getTierProgress } from '@/lib/saver-tiers';

const encouragements = [
  "Every 'no' is a win. Here's proof.",
  "Your future self will thank you.",
  "Small wins add up to big victories.",
  "You're building real wealth, one 'no' at a time.",
  "Track what you didn't buy. Watch your savings grow.",
];

const Index = () => {
  const navigate = useNavigate();
  const [goal, setGoal] = useState(() => getGoal());
  const [entries, setEntries] = useState<SavingsEntry[]>(() => {
    // Process recurring items on app load
    const recurring = processRecurringItems();
    if (recurring.length > 0) {
      toast.info(`${recurring.length} recurring saving${recurring.length > 1 ? 's' : ''} added`);
    }
    // Schedule notification reminders
    scheduleReminder();
    return getEntries();
  });
  const [animating, setAnimating] = useState(false);
  const [coinSource, setCoinSource] = useState<DOMRect | null>(null);
  const [editingEntry, setEditingEntry] = useState<SavingsEntry | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(!hasCompletedOnboarding());
  const [celebration, setCelebration] = useState<{ message: string; icon: string } | null>(null);
  const [shareSheet, setShareSheet] = useState<{ entry?: SavingsEntry } | null>(null);
  const piggyRef = useRef<HTMLDivElement>(null);

  const total = totalSaved(entries);
  const { tier } = getTierProgress(total);
  const tagline = encouragements[entries.length % encouragements.length];

  const handleSave = useCallback((entry: SavingsEntry, buttonRect?: DOMRect) => {
    // Trigger coin animation
    if (buttonRect && piggyRef.current) {
      setCoinSource(buttonRect);
      setAnimating(true);

      // Bounce the piggy after coins arrive
      setTimeout(() => {
        piggyRef.current?.classList.add('animate-piggy-bounce');
        setTimeout(() => {
          piggyRef.current?.classList.remove('animate-piggy-bounce');
        }, 300);
      }, 400);
    }

    vibrateSuccess();

    const updated = addEntry(entry);
    setEntries(updated);
    const newTotal = totalSaved(updated);
    const milestone = milestoneMessage(newTotal);

    // Check for tier-up
    const newTier = checkTierUp(newTotal);
    if (newTier) {
      vibrateMilestone();
      setCelebration({
        message: `Level up! You're now a ${newTier.name}!`,
        icon: newTier.icon,
      });
      setTimeout(() => {
        toast.success(`${newTier.icon} ${newTier.name} unlocked!`, {
          description: 'Share your new status with friends',
          action: {
            label: 'Share',
            onClick: () => setShareSheet({}),
          },
        });
      }, 2000);
    } else if (milestone) {
      vibrateMilestone();
      toast.success(milestone, {
        action: {
          label: 'Share',
          onClick: () => setShareSheet({}),
        },
      });
    } else {
      // Variable reward message + equivalence
      const reward = getRewardMessage(entry.amount);
      const equiv = getEquivalence(entry.amount);
      toast.success(reward, {
        description: `${equiv.emoji} ${equiv.text}`,
      });
    }

    // Random bonus celebration (~10% chance)
    if (!newTier && Math.random() < 0.1) {
      setTimeout(() => {
        setCelebration({
          message: 'Bonus! Keep up the great work!',
          icon: '\u{2728}',
        });
      }, 800);
    }

    // Check streak milestones
    const streak = currentStreak(updated);
    if ([7, 14, 30, 60, 100].includes(streak)) {
      setTimeout(() => {
        toast.success(`${streak}-day streak!`, {
          description: "You're on fire! Don't break the chain.",
          action: {
            label: 'Share',
            onClick: () => setShareSheet({}),
          },
        });
      }, 2500);
    }

    // Check for new achievements
    const newAchievements = checkNewAchievements(updated);
    for (const achievement of newAchievements) {
      setTimeout(() => {
        toast.success(`${achievement.icon} ${achievement.title}`, {
          description: achievement.description,
          action: {
            label: 'View All',
            onClick: () => navigate('/achievements'),
          },
        });
      }, 1500);
    }
  }, [navigate]);

  const handleAnimationComplete = useCallback(() => {
    setAnimating(false);
    setCoinSource(null);
  }, []);

  const handleDelete = useCallback((id: string) => {
    // Find the entry before deleting for undo
    const entryToDelete = getEntries().find((e) => e.id === id);
    const updated = deleteEntry(id);
    setEntries(updated);
    vibrateDelete();

    toast('Entry removed', {
      action: entryToDelete
        ? {
            label: 'Undo',
            onClick: () => {
              const restored = addEntry(entryToDelete);
              setEntries(restored);
              toast.success('Entry restored');
            },
          }
        : undefined,
    });
  }, []);

  const handleEdit = useCallback((id: string, updates: Partial<Omit<SavingsEntry, 'id' | 'createdAt'>>) => {
    const updated = updateEntry(id, updates);
    setEntries(updated);
    setEditingEntry(null);
    toast.success('Entry updated');
  }, []);

  const handleCompleteGoal = useCallback(() => {
    const currentGoal = getGoal();
    if (!currentGoal) return;
    addCompletedGoal({
      ...currentGoal,
      completedAt: new Date().toISOString(),
      amountSaved: totalSaved(entries),
    });
    clearGoal();
    setGoal(null);
    toast.success('Goal completed! Check your goal page to see it.');
  }, [entries]);

  return (
    <div className="min-h-screen bg-background">
      {showOnboarding && (
        <OnboardingOverlay onComplete={() => setShowOnboarding(false)} />
      )}

      {celebration && (
        <ConfettiCelebration
          message={celebration.message}
          icon={celebration.icon}
          onComplete={() => setCelebration(null)}
        />
      )}

      <div className="max-w-md mx-auto px-4 py-6 space-y-5 pb-20">
        <header className="flex items-center gap-4 pt-2 pb-1">
          <RobotPiggyIcon ref={piggyRef} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold text-foreground tracking-tight leading-none">
                Not<span className="text-accent">B</span><span className="text-accent">o</span>ugh<span className="text-accent">t</span>
              </h1>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {tagline}
            </p>
            {total > 0 && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-xs font-medium text-primary">
                  {tier.icon} {tier.name}
                </span>
              </div>
            )}
          </div>
        </header>

        <WeeklyRecap entries={entries} onShare={() => setShareSheet({})} />
        <GoalCard entries={entries} goal={goal} onComplete={handleCompleteGoal} />
        <QuickSaveForm onSave={handleSave} />

        <div aria-live="polite" aria-atomic="true">
          <SummaryCards entries={entries} onShareStats={() => setShareSheet({})} />
        </div>

        <div role="img" aria-label="Bar chart showing daily savings over the last 14 days">
          <SavingsChart entries={entries} />
        </div>
        <ProjectionCard entries={entries} />
        <div role="img" aria-label="Area chart projecting future savings growth if invested">
          <ProjectionChart entries={entries} />
        </div>
        <RecentEntries
          entries={entries}
          onDelete={handleDelete}
          onEdit={setEditingEntry}
          onShare={(entry) => setShareSheet({ entry })}
        />
      </div>

      <EditEntryDialog
        entry={editingEntry}
        open={!!editingEntry}
        onOpenChange={(open) => { if (!open) setEditingEntry(null); }}
        onSave={handleEdit}
      />

      <SharePreviewSheet
        open={!!shareSheet}
        onClose={() => setShareSheet(null)}
        entries={entries}
        entry={shareSheet?.entry}
      />

      {animating && coinSource && piggyRef.current && (
        <CoinAnimation
          sourceRect={coinSource}
          targetRect={piggyRef.current.getBoundingClientRect()}
          onComplete={handleAnimationComplete}
        />
      )}
    </div>
  );
};

export default Index;
