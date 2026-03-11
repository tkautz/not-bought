import { useNavigate } from 'react-router-dom';
import { getEntries } from '@/lib/storage';
import { getAllAchievements } from '@/lib/achievements';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Trophy } from 'lucide-react';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';
import { totalSaved } from '@/lib/savings';
import { getTierProgress, getAllTiers } from '@/lib/saver-tiers';
import { formatCurrencyCompact } from '@/lib/currency';

export default function Achievements() {
  const navigate = useNavigate();
  const entries = getEntries();
  const achievements = getAllAchievements(entries);
  const unlocked = achievements.filter((a) => a.unlockedAt);
  const locked = achievements.filter((a) => !a.unlockedAt);
  const total = totalSaved(entries);
  const { tier, nextTier, progressPercent, amountToNext } = getTierProgress(total);
  const allTiers = getAllTiers();

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md sm:max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-24">
        <header className="flex items-center gap-3 pt-2 pb-1">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <RobotPiggyIcon size="sm" />
            <div>
              <h1 className="text-2xl font-bold text-foreground tracking-tight">Achievements</h1>
              <p className="text-xs text-muted-foreground">
                {unlocked.length} of {achievements.length} unlocked
              </p>
            </div>
          </div>
        </header>

        {/* Saver Tier Section */}
        <Card className="border-primary/20 card-elevated bg-gradient-to-r from-primary/5 to-accent/5">
          <CardHeader className="pb-2 px-4 pt-4">
            <CardTitle className="text-base font-semibold">Saver Level</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{tier.icon}</span>
              <div className="flex-1">
                <p className="font-semibold text-foreground">{tier.name}</p>
                {nextTier ? (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrencyCompact(amountToNext)} to {nextTier.name}
                    </p>
                    <div className="h-2 bg-muted rounded-full overflow-hidden mt-1.5">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-700"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-primary font-medium">Max level reached!</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5 pt-1">
              {allTiers.map((t) => (
                <div
                  key={t.level}
                  className={`flex flex-col items-center gap-0.5 ${
                    t.level <= tier.level ? '' : 'opacity-30 grayscale'
                  }`}
                  title={t.name}
                >
                  <span className="text-lg">{t.icon}</span>
                  <span className="text-[8px] text-muted-foreground font-medium">{t.level}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {unlocked.length > 0 && (
          <Card className="border-primary/20 card-elevated">
            <CardHeader className="pb-2 px-4 pt-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-primary" />
                <CardTitle className="text-base font-semibold">Unlocked</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              {unlocked.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-2 px-2 rounded-md bg-primary/5">
                  <span className="text-2xl" role="img" aria-label={a.title}>{a.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.description}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {locked.length > 0 && (
          <Card className="border-border/50 card-elevated">
            <CardHeader className="pb-2 px-4 pt-4">
              <CardTitle className="text-base font-semibold text-muted-foreground">Locked</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 space-y-2">
              {locked.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-2 px-2 rounded-md opacity-50">
                  <span className="text-2xl grayscale" role="img" aria-label={a.title}>{a.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.description}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
