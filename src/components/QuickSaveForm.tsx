import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CATEGORIES, SavingsEntry } from '@/lib/types';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';

interface Props {
  onSave: (entry: SavingsEntry) => void;
}

export default function QuickSaveForm({ onSave }: Props) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('');

  const handleSave = () => {
    const parsed = parseFloat(amount);
    if (!parsed || parsed <= 0) return;
    onSave({
      id: crypto.randomUUID(),
      amount: parsed,
      note: note.trim() || undefined,
      category: category || undefined,
      createdAt: new Date().toISOString(),
    });
    setAmount('');
    setNote('');
    setCategory('');
  };

  return (
    <Card className="savings-glow border-primary/20">
      <CardContent className="pt-6 space-y-3">
        <div className="mb-1 flex items-center gap-3">
          <RobotPiggyIcon className="h-11 w-11 rounded-2xl" />
          <div>
            <span className="block font-semibold text-foreground">I just didn't buy...</span>
            <span className="text-xs text-muted-foreground">One tiny decision, one bigger savings total.</span>
          </div>
        </div>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="pl-7 text-lg h-12 font-semibold"
            autoFocus
          />
        </div>
        <Input
          placeholder="What were you tempted by? (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="h-10"
        />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Category (optional)" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          onClick={handleSave}
          disabled={!amount || parseFloat(amount) <= 0}
          className="w-full h-12 text-base font-semibold"
        >
          Save it! 💪
        </Button>
      </CardContent>
    </Card>
  );
}

