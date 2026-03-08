import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppSettings, SavingsEntry } from '@/lib/types';
import { getSettings, saveSettings, clearAllEntries, exportEntriesAsJson, exportEntriesAsCsv, getEntries, addEntry } from '@/lib/storage';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
import { ArrowLeft, Download, Upload, Trash2, Moon, TrendingUp, Target, Globe, Shield, Info, Bell, Repeat, Trophy, Plus, X, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import { CURRENCIES } from '@/lib/currency';
import {
  isNotificationsSupported,
  isNotificationsEnabled,
  setNotificationsEnabled,
  requestNotificationPermission,
  getNotificationTime,
  setNotificationTime,
} from '@/lib/notifications';
import {
  RecurringItem,
  getRecurringItems,
  addRecurringItem,
  deleteRecurringItem,
} from '@/lib/recurring';
import { CATEGORIES } from '@/lib/types';
import { getUnlockedCount, getTotalCount } from '@/lib/achievements';
import { formatCurrencyCompact } from '@/lib/currency';

export default function Settings() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<AppSettings>(getSettings);
  const [hasChanges, setHasChanges] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [notificationsOn, setNotificationsOn] = useState(isNotificationsEnabled);
  const [notifTime, setNotifTime] = useState(getNotificationTime);
  const [recurringItems, setRecurringItems] = useState<RecurringItem[]>(getRecurringItems);
  const [showAddRecurring, setShowAddRecurring] = useState(false);
  const [newRecurringName, setNewRecurringName] = useState('');
  const [newRecurringAmount, setNewRecurringAmount] = useState('');
  const [newRecurringFrequency, setNewRecurringFrequency] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [newRecurringCategory, setNewRecurringCategory] = useState('');
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');
  const [showImportHelp, setShowImportHelp] = useState(false);
  const entries = getEntries();
  const unlockedCount = getUnlockedCount(entries);
  const totalCount = getTotalCount();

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
    const dateStr = new Date().toISOString().slice(0, 10);
    let data: string;
    let mimeType: string;
    let filename: string;

    if (exportFormat === 'csv') {
      data = exportEntriesAsCsv();
      mimeType = 'text/csv';
      filename = `notbought-data-${dateStr}.csv`;
    } else {
      data = exportEntriesAsJson();
      mimeType = 'application/json';
      filename = `notbought-data-${dateStr}.json`;
    }

    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Data exported as ${exportFormat.toUpperCase()}`);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (!Array.isArray(data)) {
          toast.error('Invalid file: expected an array of entries');
          return;
        }

        // Validate entries have required fields
        const valid = data.every(
          (entry: unknown) =>
            typeof entry === 'object' &&
            entry !== null &&
            'id' in entry &&
            'amount' in entry &&
            'createdAt' in entry
        );

        if (!valid) {
          toast.error('Invalid file: entries missing required fields (id, amount, createdAt)');
          return;
        }

        const existingIds = new Set(getEntries().map((e) => e.id));
        let imported = 0;

        for (const entry of data as SavingsEntry[]) {
          if (!existingIds.has(entry.id)) {
            addEntry(entry);
            imported++;
          }
        }

        toast.success(`Imported ${imported} new entries (${data.length - imported} duplicates skipped)`);
      } catch {
        toast.error('Could not parse file. Make sure it is a valid NotBought JSON export.');
      }
    };
    reader.readAsText(file);
    // Reset so the same file can be re-selected
    e.target.value = '';
  };

  const handleClearAll = () => {
    clearAllEntries();
    toast.success('All data cleared');
  };

  const handleToggleNotifications = async (enabled: boolean) => {
    if (enabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        toast.error('Notification permission denied. Enable it in your browser settings.');
        return;
      }
    }
    setNotificationsEnabled(enabled);
    setNotificationsOn(enabled);
    toast.success(enabled ? 'Daily reminders enabled' : 'Reminders disabled');
  };

  const handleNotifTimeChange = (time: string) => {
    setNotifTime(time);
    setNotificationTime(time);
  };

  const handleAddRecurring = () => {
    const amount = parseFloat(newRecurringAmount);
    if (!newRecurringName.trim() || !amount || amount <= 0) {
      toast.error('Enter a name and amount');
      return;
    }
    const item: RecurringItem = {
      id: crypto.randomUUID(),
      name: newRecurringName.trim(),
      amount,
      category: newRecurringCategory || undefined,
      frequency: newRecurringFrequency,
      createdAt: new Date().toISOString(),
    };
    const updated = addRecurringItem(item);
    setRecurringItems(updated);
    setNewRecurringName('');
    setNewRecurringAmount('');
    setNewRecurringCategory('');
    setShowAddRecurring(false);
    toast.success('Recurring saving added');
  };

  const handleDeleteRecurring = (id: string) => {
    const updated = deleteRecurringItem(id);
    setRecurringItems(updated);
    toast('Recurring item removed');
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

        {/* Currency */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <CardTitle className="text-base font-semibold">Currency</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <Select value={settings.currency} onValueChange={(v) => update({ currency: v })}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.symbol} {c.code} — {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Hourly Wage */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-accent" />
              <CardTitle className="text-base font-semibold">Hourly Wage</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-2">
            <p className="text-[10px] text-muted-foreground">
              Set your hourly wage to see how many hours of work each purchase would cost
            </p>
            <Input
              type="number"
              inputMode="decimal"
              placeholder="e.g., 25"
              value={settings.hourlyWage || ''}
              onChange={(e) => {
                const val = e.target.value ? parseFloat(e.target.value) : undefined;
                update({ hourlyWage: val });
              }}
              className="h-10"
            />
          </CardContent>
        </Card>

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

        {/* Recurring Savings */}
        <Card className="border-border/50 card-elevated">
          <CardHeader className="pb-2 px-4 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Repeat className="h-4 w-4 text-primary" />
                <CardTitle className="text-base font-semibold">Recurring Savings</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setShowAddRecurring(!showAddRecurring)}
              >
                {showAddRecurring ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <p className="text-[10px] text-muted-foreground">
              Track subscriptions you cancelled or recurring purchases you stopped
            </p>

            {showAddRecurring && (
              <div className="space-y-2 p-3 bg-muted/30 rounded-lg">
                <Input
                  placeholder="What did you cancel? (e.g., Netflix)"
                  value={newRecurringName}
                  onChange={(e) => setNewRecurringName(e.target.value)}
                  className="h-9 text-sm"
                />
                <Input
                  type="number"
                  inputMode="decimal"
                  placeholder="Amount"
                  value={newRecurringAmount}
                  onChange={(e) => setNewRecurringAmount(e.target.value)}
                  className="h-9 text-sm"
                />
                <div className="flex gap-2">
                  <Select value={newRecurringFrequency} onValueChange={(v) => setNewRecurringFrequency(v as 'daily' | 'weekly' | 'monthly')}>
                    <SelectTrigger className="h-9 text-xs flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={newRecurringCategory} onValueChange={setNewRecurringCategory}>
                    <SelectTrigger className="h-9 text-xs flex-1">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleAddRecurring} className="w-full h-9 text-sm">
                  Add Recurring Saving
                </Button>
              </div>
            )}

            {recurringItems.length === 0 && !showAddRecurring && (
              <p className="text-xs text-muted-foreground text-center py-2">
                No recurring savings yet
              </p>
            )}

            {recurringItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatCurrencyCompact(item.amount)} / {item.frequency}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-muted-foreground hover:text-destructive shrink-0"
                  onClick={() => handleDeleteRecurring(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Notifications */}
        {isNotificationsSupported() && (
          <Card className="border-border/50 card-elevated">
            <CardHeader className="pb-2 px-4 pt-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-base font-semibold">Reminders</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm">Daily Reminder</Label>
                  <p className="text-[10px] text-muted-foreground">Get reminded to log your savings</p>
                </div>
                <Switch
                  checked={notificationsOn}
                  onCheckedChange={handleToggleNotifications}
                />
              </div>
              {notificationsOn && (
                <div className="flex items-center gap-2">
                  <Label className="text-sm flex-1">Reminder Time</Label>
                  <Input
                    type="time"
                    value={notifTime}
                    onChange={(e) => handleNotifTimeChange(e.target.value)}
                    className="h-9 w-32 text-sm"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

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
            {/* Export */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label className="text-sm">Export Format</Label>
                <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as 'csv' | 'json')}>
                  <SelectTrigger className="h-8 w-24 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="csv">CSV</SelectItem>
                    <SelectItem value="json">JSON</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" onClick={handleExport} className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Export Data
              </Button>
            </div>

            {/* Import */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="w-full">
              <Upload className="h-4 w-4 mr-2" />
              Import Data from JSON
            </Button>
            <button
              onClick={() => setShowImportHelp(!showImportHelp)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {showImportHelp ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              What format should my import file be?
            </button>
            {showImportHelp && (
              <div className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-3 space-y-2">
                <p>Import accepts a <strong className="text-foreground">JSON file</strong> containing an array of entries.</p>
                <p><strong className="text-foreground">Required fields:</strong></p>
                <ul className="list-disc list-inside space-y-0.5 pl-1">
                  <li><code className="text-[11px] bg-muted px-1 rounded">id</code> — unique string</li>
                  <li><code className="text-[11px] bg-muted px-1 rounded">amount</code> — number (e.g. 9.99)</li>
                  <li><code className="text-[11px] bg-muted px-1 rounded">createdAt</code> — ISO date string (e.g. "2025-01-15T10:30:00.000Z")</li>
                </ul>
                <p><strong className="text-foreground">Optional fields:</strong> <code className="text-[11px] bg-muted px-1 rounded">note</code>, <code className="text-[11px] bg-muted px-1 rounded">category</code>, <code className="text-[11px] bg-muted px-1 rounded">productName</code>, <code className="text-[11px] bg-muted px-1 rounded">productUrl</code>, <code className="text-[11px] bg-muted px-1 rounded">imageUrl</code></p>
                <p><strong className="text-foreground">Valid categories:</strong> Food & Drinks, Shopping, Entertainment, Tech, Clothing, Travel, Subscriptions, Other</p>
                <p className="text-muted-foreground/80 italic">Tip: Export your data first and use it as a template.</p>
              </div>
            )}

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

        {/* About & Legal */}
        <Card className="border-border/50 card-elevated">
          <CardContent className="px-4 py-4 space-y-1">
            <button
              onClick={() => navigate('/achievements')}
              className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-muted/30 rounded-md px-2 -mx-2 transition-colors"
            >
              <Trophy className="h-4 w-4 text-accent shrink-0" />
              <span className="text-sm font-medium text-foreground flex-1">
                Achievements
                <span className="text-xs text-muted-foreground ml-2">{unlockedCount}/{totalCount}</span>
              </span>
              <ArrowLeft className="h-3.5 w-3.5 text-muted-foreground rotate-180" />
            </button>

            <div className="border-t border-border/30" />

            <button
              onClick={() => navigate('/privacy')}
              className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-muted/30 rounded-md px-2 -mx-2 transition-colors"
            >
              <Shield className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm font-medium text-foreground flex-1">Privacy Policy</span>
              <ArrowLeft className="h-3.5 w-3.5 text-muted-foreground rotate-180" />
            </button>
            <button
              onClick={() => navigate('/about')}
              className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-muted/30 rounded-md px-2 -mx-2 transition-colors"
            >
              <Info className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm font-medium text-foreground flex-1">About NotBought</span>
              <ArrowLeft className="h-3.5 w-3.5 text-muted-foreground rotate-180" />
            </button>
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
