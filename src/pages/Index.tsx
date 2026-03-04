import { useState, useCallback } from 'react';
import { SavingsEntry } from '@/lib/types';
import { getEntries, addEntry, deleteEntry } from '@/lib/storage';
import { milestoneMessage, totalSaved } from '@/lib/savings';
import QuickSaveForm from '@/components/QuickSaveForm';
import SummaryCards from '@/components/SummaryCards';
import SavingsChart from '@/components/SavingsChart';
import RecentEntries from '@/components/RecentEntries';
import ProjectionCard from '@/components/ProjectionCard';
import ProjectionChart from '@/components/ProjectionChart';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import { toast } from 'sonner';

const Index = () => {
  const [entries, setEntries] = useState<SavingsEntry[]>(getEntries);

  const handleSave = useCallback((entry: SavingsEntry) => {
    const updated = addEntry(entry);
    setEntries(updated);
    const total = totalSaved(updated);
    const milestone = milestoneMessage(total);
    if (milestone) {
      toast.success(milestone);
    } else {
      toast.success('Saved! You resisted the urge.');
    }
  }, []);

  const handleDelete = useCallback((id: string) => {
    const updated = deleteEntry(id);
    setEntries(updated);
    toast('Entry removed');
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-4 py-6 space-y-5 pb-20">
        <header className="flex items-center gap-4 pt-2 pb-1">
          <RobotPiggyIcon className="shrink-0" />
          <div>
            <h1 className="text-3xl font-bold text-foreground tracking-tight leading-none">
              Not<span className="text-accent">B</span><span className="text-accent">o</span>ugh<span className="text-accent">t</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track what you didn't buy. Watch your savings grow.
            </p>
          </div>
        </header>

        <QuickSaveForm onSave={handleSave} />
        <SummaryCards entries={entries} />
        <SavingsChart entries={entries} />
        <ProjectionCard entries={entries} />
        <ProjectionChart entries={entries} />
        <RecentEntries entries={entries} onDelete={handleDelete} />
      </div>
    </div>
  );
};

export default Index;
