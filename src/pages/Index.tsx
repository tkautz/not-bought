import { useState, useCallback, useRef } from 'react';
import { SavingsEntry } from '@/lib/types';
import { getEntries, addEntry, deleteEntry, updateEntry } from '@/lib/storage';
import { milestoneMessage, totalSaved } from '@/lib/savings';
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
import { toast } from 'sonner';
import { shareMilestone } from '@/lib/share';

const encouragements = [
  "Every 'no' is a win. Here's proof.",
  "Your future self will thank you.",
  "Small wins add up to big victories.",
  "You're building real wealth, one 'no' at a time.",
  "Track what you didn't buy. Watch your savings grow.",
];

const Index = () => {
  const [entries, setEntries] = useState<SavingsEntry[]>(getEntries);
  const [animating, setAnimating] = useState(false);
  const [coinSource, setCoinSource] = useState<DOMRect | null>(null);
  const [editingEntry, setEditingEntry] = useState<SavingsEntry | null>(null);
  const piggyRef = useRef<HTMLDivElement>(null);

  const tagline = encouragements[entries.length % encouragements.length];

  const handleSave = useCallback((entry: SavingsEntry, buttonRect?: DOMRect) => {
    // Trigger coin animation
    if (buttonRect && piggyRef.current) {
      const targetRect = piggyRef.current.getBoundingClientRect();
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

    const updated = addEntry(entry);
    setEntries(updated);
    const total = totalSaved(updated);
    const milestone = milestoneMessage(total);
    if (milestone) {
      toast.success(milestone, {
        action: {
          label: 'Share',
          onClick: () => shareMilestone(total, updated.length),
        },
      });
    } else {
      toast.success('Saved! You resisted the urge.');
    }
  }, []);

  const handleAnimationComplete = useCallback(() => {
    setAnimating(false);
    setCoinSource(null);
  }, []);

  const handleDelete = useCallback((id: string) => {
    const updated = deleteEntry(id);
    setEntries(updated);
    toast('Entry removed');
  }, []);

  const handleEdit = useCallback((id: string, updates: Partial<Omit<SavingsEntry, 'id' | 'createdAt'>>) => {
    const updated = updateEntry(id, updates);
    setEntries(updated);
    setEditingEntry(null);
    toast.success('Entry updated');
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-4 py-6 space-y-5 pb-20">
        <header className="flex items-center gap-4 pt-2 pb-1">
          <RobotPiggyIcon ref={piggyRef} className="shrink-0" />
          <div>
            <h1 className="text-3xl font-bold text-foreground tracking-tight leading-none">
              Not<span className="text-accent">B</span><span className="text-accent">o</span>ugh<span className="text-accent">t</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {tagline}
            </p>
          </div>
        </header>

        <GoalCard entries={entries} />
        <QuickSaveForm onSave={handleSave} />
        <SummaryCards entries={entries} />

        <SavingsChart entries={entries} />
        <ProjectionCard entries={entries} />
        <ProjectionChart entries={entries} />
        <RecentEntries entries={entries} onDelete={handleDelete} onEdit={setEditingEntry} />
      </div>

      <EditEntryDialog
        entry={editingEntry}
        open={!!editingEntry}
        onOpenChange={(open) => { if (!open) setEditingEntry(null); }}
        onSave={handleEdit}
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
