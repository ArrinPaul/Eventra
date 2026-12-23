'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { savePreferences } from '@/app/actions/users';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useWebPush } from '@/hooks/use-web-push';
import type { Preferences } from '@/lib/preferences';

const ITEMS: { key: keyof Preferences; label: string; description: string }[] = [
  { key: 'email', label: 'Emails from organizers', description: 'Updates, announcements and feedback requests. Tickets and cancellations are always sent.' },
  { key: 'eventReminders', label: 'Event reminders', description: 'An email the day before an event you registered for.' },
  { key: 'publicProfile', label: 'Let people find me', description: 'Show me in networking and in search.' },
];

export default function UserPreferencesPanel({ initial }: { initial: Preferences }) {
  const { toast } = useToast();
  const [prefs, setPrefs] = useState(initial);
  const [saving, setSaving] = useState(false);

  const push = useWebPush();

  const handlePush = async () => {
    try {
      await push.toggle();
    } catch (error) {
      toast({ title: 'Nothing was changed', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await savePreferences(prefs);
      toast({ title: 'Preferences saved' });
    } catch {
      toast({ title: 'Your preferences were not saved', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-4xl font-bold tracking-tight">Preferences</h1>
      <Card>
        <CardContent className="divide-y divide-border p-0">
          {ITEMS.map(({ key, label, description }) => (
            <div key={key} className="flex items-center justify-between gap-6 p-6">
              <div className="space-y-1">
                <Label htmlFor={key} className="text-base">{label}</Label>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
              <Switch id={key} checked={prefs[key]} onCheckedChange={(checked) => setPrefs({ ...prefs, [key]: checked })} />
            </div>
          ))}
        </CardContent>
      </Card>
      {push.isSupported && (
        <Card>
          <CardContent className="flex items-center justify-between gap-6 p-6">
            <div className="space-y-1">
              <Label htmlFor="push" className="text-base">Notifications on this device</Label>
              <p className="text-sm text-muted-foreground">Reminders, waitlist seats and announcements, even when Eventra is closed. Saved right away.</p>
            </div>
            <Switch id="push" checked={push.isSubscribed} disabled={push.loading} onCheckedChange={handlePush} />
          </CardContent>
        </Card>
      )}
      <Button onClick={handleSave} disabled={saving}>
        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save changes
      </Button>
    </div>
  );
}
