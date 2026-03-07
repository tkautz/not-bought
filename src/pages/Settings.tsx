import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppSettings } from '@/lib/types';
import { getSettings, saveSettings, clearAllEntries, exportEntriesAsJson } from '@/lib/storage';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { ArrowLeft, Download, Trash2, Moon, TrendingUp, Target } from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';

export default function Settings() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<AppSettings>(getSettings);
  const [hasChanges, setHasChanges] = useState(false);

  const update = (partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    setHasChanges(true);
  };

  const handleSave = () => {
    saveSettings(settings);
    setHasChanges(false);
    toast.success('Settings saved');
  };

  const handleExport = () => {
    const json = exportEntriesAsJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `notbought-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Data exported');
  };

  const handleClearAll = () => {
    clearAllEntries();
    toast.success('All data cleared');
  };

  const updateProjectionYear = (index: number, value: string) => {
    const num = parseInt(value);
    if (isNaN(num) || num < 1 || num > 50) return;
    const newYears = [...settings.projectionYears] as [number, number, number];
    newYears[index] = num;
    update({ projectionYears: newYears });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-4 py-6 space-y-5 pb-24">
        <header className="flex items-center gap-3 pt-2 pb-1">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <RobotPiggyIcon size="sm" />
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Settings</h1>
          </div>
        </header>

        {/* Investment Assumptions */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <CardTitle className="text-base font-semibold">Investment Assumptions</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Annual Return Rate</Label>
                <span className="text-sm font-semibold text-primary">
                  {Math.round(settings.annualReturnRate * 100)}%
                </span>
              </div>
              <Slider
                value={[settings.annualReturnRate * 100]}
                onValueChange={([v]) => update({ annualReturnRate: v / 100 })}
                min={1}
                max={15}
                step={1}
              />
              <p className="text-[10px] text-muted-foreground">
                Historical S&P 500 average: ~7% after inflation, ~10% nominal
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Inflation Rate</Label>
                <span className="text-sm font-semibold text-accent">
                  {Math.round(settings.inflationRate * 100)}%
                </span>
              </div>
              <Slider
                value={[settings.inflationRate * 100]}
                onValueChange={([v]) => update({ inflationRate: v / 100 })}
                min={0}
                max={10}
                step={1}
              />
              <p className="text-[10px] text-muted-foreground">
                Used to show inflation-adjusted (real) projection values
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Projection Periods */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-accent" />
              <CardTitle className="text-base font-semibold">Projection Periods</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid grid-cols-3 gap-3">
              {settings.projectionYears.map((y, i) => (
                <div key={i} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Period {i + 1}</Label>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={y}
                      onChange={(e) => updateProjectionYear(i, e.target.value)}
                      className="h-9 text-center"
                      min={1}
                      max={50}
                    />
                    <span className="text-xs text-muted-foreground">yr</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Appearance */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base font-semibold">Appearance</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm">Dark Mode</Label>
                <p className="text-[10px] text-muted-foreground">Switch between light and dark themes</p>
              </div>
              <Switch
                checked={theme === 'dark'}
                onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
              />
            </div>
          </CardContent>
        </Card>

        {/* Data Management */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base font-semibold">Your Data</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <Button variant="outline" onClick={handleExport} className="w-full">
              <Download className="h-4 w-4 mr-2" />
              Export Data as JSON
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="w-full">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Clear All Data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete all your savings entries. This action cannot be undone.
                    Consider exporting your data first.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleClearAll}>
                    Yes, clear everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>

        {/* Save Button */}
        {hasChanges && (
          <div className="fixed bottom-20 left-0 right-0 px-4">
            <div className="max-w-md mx-auto">
              <Button onClick={handleSave} className="w-full h-12 text-base font-semibold shadow-lg">
                Save Settings
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
