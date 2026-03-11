import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Shield } from 'lucide-react';
import RobotPiggyIcon from '@/components/RobotPiggyIcon';

export default function Privacy() {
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
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Privacy Policy</h1>
          </div>
        </header>

        <Card className="border-border/50 card-elevated">
          <CardContent className="pt-5 pb-5 px-5 space-y-4 text-sm text-foreground leading-relaxed">
            <div className="flex items-center gap-2 text-primary">
              <Shield className="h-5 w-5" />
              <p className="font-semibold text-base">Your privacy matters</p>
            </div>

            <p className="text-muted-foreground">
              <strong className="text-foreground">Last updated:</strong> March 2026
            </p>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">Data Storage</h2>
              <p className="text-muted-foreground">
                NotBought stores all your data locally on your device using your browser's
                localStorage. Your savings entries, settings, and goals never leave your device
                and are not transmitted to any server.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">Product URL Lookups</h2>
              <p className="text-muted-foreground">
                When you paste a product URL, that URL is sent to our server solely to
                retrieve the product name, price, and image. We do not log, store, or share
                these URLs. No cookies or tracking identifiers are used.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">No Analytics or Tracking</h2>
              <p className="text-muted-foreground">
                NotBought does not use any analytics services, advertising SDKs, or tracking
                pixels. We do not collect usage data, crash reports, or device information.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">No Account Required</h2>
              <p className="text-muted-foreground">
                NotBought does not require registration or login. There are no user accounts,
                email collection, or personal information gathered.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">Data Export & Deletion</h2>
              <p className="text-muted-foreground">
                You can export your data as a JSON file at any time from Settings. You can
                also clear all data from Settings, which permanently removes everything
                from your device.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">Third-Party Services</h2>
              <p className="text-muted-foreground">
                NotBought uses Google Fonts for typography. Google's privacy policy applies
                to font loading. No other third-party services are used.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">Changes to This Policy</h2>
              <p className="text-muted-foreground">
                Any changes to this privacy policy will be reflected on this page with an
                updated date. Since there is no account system, we cannot notify users
                directly of changes.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-semibold text-foreground">Contact</h2>
              <p className="text-muted-foreground">
                If you have questions about this privacy policy, please open an issue on
                our GitHub repository.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
