'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSystemSettings, updateSystemSettings } from '@/app/actions/admin';
import { getSystemHealth, type SystemHealth } from '@/app/actions/health';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/core/utils/utils';
import type { SystemSettings as Settings } from '@/lib/settings';

const FEATURES = [
  { key: 'chatEnabled', label: 'Messages' },
  { key: 'feedEnabled', label: 'Feed and communities' },
  { key: 'gamificationEnabled', label: 'Points and badges' },
  { key: 'aiRecommendations', label: 'Suggested events' },
] as const;
const STATES = { operational: 'Working', degraded: 'Slow', down: 'Not working', unconfigured: 'Not set up' };

export function SystemSettings() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [email, setEmail] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [current, services] = await Promise.all([getSystemSettings(), getSystemHealth()]);
      setSettings(current);
      setEmail(current.supportEmail ?? '');
      setHealth(services);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (changes: Partial<Settings>) => {
    setBusy(true);
    const result = await updateSystemSettings(changes).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'The setting was not saved', description: result?.error, variant: 'destructive' });
    setSettings(result.settings);
    toast({ title: 'Saved' });
  };

  if (failed) return <LoadError what="the settings" onRetry={load} />;
  if (!settings || !health) return <Skeleton className="h-96 rounded-xl" />;
  const services = [
    { name: 'Database', status: health.database.status, note: health.database.status === 'operational' ? `Answers in ${health.database.latency} ms` : '' },
    { name: 'Email', status: health.email.status, note: health.email.provider },
    { name: 'Pictures and files', status: health.storage.status, note: 'Vercel Blob' },
    { name: 'AI', status: health.ai.status, note: health.ai.model },
  ];

  return (
    <div className="max-w-2xl space-y-10">
      <section>
        <h2 className="text-h3 text-notion-ink">Parts of the app</h2>
        <p className="mt-1 text-body-sm text-notion-ink-secondary">Switch a part off and it disappears for everyone.</p>
        <div className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
          {FEATURES.map(({ key, label }) => (
            <label key={key} className="flex items-center justify-between p-4 text-body-sm font-medium text-notion-ink">{label}<Switch checked={settings[key]} disabled={busy} onCheckedChange={(on) => save({ [key]: on })} /></label>
          ))}
        </div>
      </section>

      <form onSubmit={(e) => { e.preventDefault(); save({ supportEmail: email.trim() }); }} className="space-y-1.5">
        <Label htmlFor="support-email">Email for help</Label>
        <div className="flex gap-2"><Input id="support-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /><Button type="submit" variant="outline" disabled={busy || email.trim() === (settings.supportEmail ?? '')}>Save</Button></div>
      </form>

      <section>
        <h2 className="text-h3 text-notion-ink">Close Eventra for a while</h2>
        <label className={cn('mt-4 flex items-center justify-between gap-4 rounded-xl border p-4', settings.maintenanceMode ? 'border-data-negative bg-data-negative-soft' : 'border-border bg-card')}>
          <span><span className="block text-body-sm font-medium text-notion-ink">{settings.maintenanceMode ? 'Eventra is closed' : 'Eventra is open'}</span><span className="text-caption text-notion-ink-secondary">While it is closed, everyone except admins sees a page that says you will be back soon.</span></span>
          <Switch checked={settings.maintenanceMode} disabled={busy} aria-label="Close Eventra" onCheckedChange={(on) => save({ maintenanceMode: on, lastMaintenanceAt: on ? null : new Date().toISOString() })} />
        </label>
      </section>

      <section>
        <div className="flex items-center justify-between"><h2 className="text-h3 text-notion-ink">Services</h2><Button size="sm" variant="ghost" onClick={load}>Check again</Button></div>
        <dl className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
          {services.map((service) => (
            <div key={service.name} className="flex items-center justify-between gap-4 p-4">
              <dt><span className="block text-body-sm font-medium text-notion-ink">{service.name}</span><span className="text-caption text-notion-ink-muted">{service.note}</span></dt>
              <dd className="flex items-center gap-2 text-body-sm text-notion-ink-secondary"><span aria-hidden className={cn('h-2 w-2 rounded-full', service.status === 'operational' ? 'bg-data-positive' : service.status === 'down' ? 'bg-data-negative' : 'bg-data-warning')} />{STATES[service.status]}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
