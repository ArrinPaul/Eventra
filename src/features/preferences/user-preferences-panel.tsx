'use client';

import { useState } from 'react';
import { savePreferences } from '@/app/actions/users';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useWebPush } from '@/hooks/use-web-push';
import type { Preferences } from '@/lib/preferences';
import { reasonOf } from '@/lib/reason';

const ITEMS: { key: keyof Preferences; label: string; description: string }[] = [
  { key: 'email', label: 'Emails from organizers', description: 'Updates, announcements and feedback requests. Tickets and cancellations are always sent.' },
  { key: 'eventReminders', label: 'Event reminders', description: 'An email the day before an event you registered for.' },
  { key: 'publicProfile', label: 'Let people find me', description: 'Show me in networking and in search.' },
];

interface RowProps { id: string; label: string; description: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }

const Row = ({ id, label, description, checked, disabled, onChange }: RowProps) => (
  <div className="flex items-center justify-between gap-6 p-4">
    <div>
      <Label htmlFor={id}>{label}</Label>
      <p className="mt-0.5 text-caption text-notion-ink-muted">{description}</p>
    </div>
    <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
  </div>
);

export default function UserPreferencesPanel({ initial }: { initial: Preferences }) {
  const { toast } = useToast();
  const [prefs, setPrefs] = useState(initial);
  const [saving, setSaving] = useState(false);
  const push = useWebPush();

  const change = async (key: keyof Preferences, on: boolean) => {
    const old = prefs;
    const next = { ...prefs, [key]: on };
    setPrefs(next);
    setSaving(true);
    try {
      await savePreferences(next);
    } catch {
      setPrefs(old);
      toast({ title: 'The change was not saved', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const togglePush = async () => {
    try {
      await push.toggle();
    } catch (error) {
      toast({ title: 'Nothing was changed', description: reasonOf(error), variant: 'destructive' });
    }
  };

  return (
    <section>
      <h2 className="mb-3 text-h3 text-notion-ink">Messages and privacy</h2>
      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {ITEMS.map(({ key, label, description }) => <Row key={key} id={key} label={label} description={description} checked={prefs[key]} disabled={saving} onChange={(on) => change(key, on)} />)}
        {push.isSupported && (
          <Row id="push" label="Notifications on this device" description="Reminders, waitlist seats and announcements, even when Eventra is closed." checked={push.isSubscribed} disabled={push.loading} onChange={togglePush} />
        )}
      </div>
    </section>
  );
}
