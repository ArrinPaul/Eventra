'use client';

import { useCallback, useEffect, useState } from 'react';
import { createWebhook, deleteWebhook, listWebhooks } from '@/app/actions/organizer-tools';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

const EVENTS: Record<string, string> = { 'registration.created': 'Somebody registers', 'checkin.completed': 'Somebody checks in', 'event.cancelled': 'The event is cancelled' };

export function WebhookManager({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [hooks, setHooks] = useState<Awaited<ReturnType<typeof listWebhooks>>>([]);
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState(['registration.created']);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { listWebhooks(eventId).then(setHooks).catch(() => {}); }, [eventId]);
  useEffect(load, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await createWebhook({ url: url.trim(), events, eventId }).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'It was not connected', description: result?.error, variant: 'destructive' });
    setUrl('');
    load();
    toast({ title: 'Connected' });
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-title text-notion-ink">Connect another tool</h2>
      <p className="mt-1 text-caption text-notion-ink-muted">Sends a message (a webhook) to Zapier, Make or your own site.</p>
      <form onSubmit={add} className="mt-4 space-y-3">
        <div className="space-y-1.5"><Label htmlFor="hook-url">Address</Label><Input id="hook-url" type="url" required placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></div>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-body-sm font-medium">When</legend>
          {Object.entries(EVENTS).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-body-sm"><Checkbox checked={events.includes(value)} onCheckedChange={(on) => setEvents((all) => (on ? [...all, value] : all.filter((v) => v !== value)))} />{label}</label>
          ))}
        </fieldset>
        <Button type="submit" size="sm" variant="outline" disabled={busy || !url.trim() || events.length === 0}>Connect</Button>
      </form>
      {hooks.length > 0 && (
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {hooks.map((hook) => (
            <li key={hook.id} className="py-3">
              <p className="truncate font-mono text-caption text-notion-ink" title={hook.url}>{hook.url}</p>
              <p className="text-caption text-notion-ink-muted">{hook.events.map((v) => EVENTS[v] ?? v).join(', ')}</p>
              <div className="-ml-3 mt-1 flex">
                <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(hook.secret).then(() => toast({ title: 'Secret copied', description: 'Use it to check that a message really comes from Eventra.' }))}>Copy secret</Button>
                <ConfirmButton size="sm" variant="ghost" title="Disconnect this tool?" action="Disconnect" onConfirm={() => deleteWebhook(hook.id).then(load, () => toast({ title: 'It was not disconnected', variant: 'destructive' }))}>Disconnect</ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
