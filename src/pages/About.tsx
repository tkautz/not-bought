import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Heart, Shield, ExternalLink } from 'lucide-react';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';

const APP_VERSION = '1.0.0';

export default function About() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md sm:max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-5 pb-24">
        <header className="flex items-center gap-3 pt-2 pb-1">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <RobotPiggyIcon size="sm" />
            <h1 className="text-2xl font-bold text-foreground tracking-tight">About</h1>
          </div>
        </header>

        <Card className="border-border/50 card-elevated">
          <CardContent className="pt-6 pb-6 flex flex-col items-center text-center gap-4">
            <RobotPiggyIcon className="h-20 w-20" />
            <div>
              <h2 className="text-xl font-bold text-foreground">NotBought</h2>
              <p className="text-sm text-muted-foreground mt-1">Version {APP_VERSION}</p>
            </div>
            <p className="text-sm text-muted-foreground max-w-xs">
              Track what you didn't buy, watch your savings grow, and see how much you'd have
              if you invested it. Your tiny robot financial companion.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/50 card-elevated">
          <CardContent className="pt-5 pb-5 px-5 space-y-3">
            <button
              onClick={() => navigate('/privacy')}
              className="w-full flex items-center gap-3 py-2 text-left hover:bg-muted/30 rounded-md px-2 -mx-2 transition-colors"
            >
              <Shield className="h-4 w-4 text-primary shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">Privacy Policy</p>
                <p className="text-xs text-muted-foreground">How we handle your data</p>
              </div>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </button>

            <div className="border-t border-border/30" />

            <div className="flex items-center gap-3 py-2 px-2 -mx-2">
              <Heart className="h-4 w-4 text-accent shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">Made with care</p>
                <p className="text-xs text-muted-foreground">
                  Built to help you save more by spending less
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
