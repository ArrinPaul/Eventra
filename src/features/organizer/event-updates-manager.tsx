'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { createEventUpdate, deleteEventUpdate, getEventUpdates } from '@/app/actions/event-updates';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

type Update = Awaited<ReturnType<typeof getEventUpdates>>[number];
const TYPES: Record<string, string> = {
  announcement: 'News', schedule_change: 'New time', location_change: 'New place', cancellation: 'Cancelled', reminder: 'Reminder', general: 'Something else',
};
const EMPTY = { title: '', content: '', type: 'announcement', sendEmail: true };

export function EventUpdatesManager({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [updates, setUpdates] = useState<Update[]>([]);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    getEventUpdates(eventId).then(setUpdates).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await createEventUpdate({ eventId, ...form, title: form.title.trim(), content: form.content.trim() }).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'The update was not sent', description: result?.error, variant: 'destructive' });
    toast({ title: form.sendEmail ? 'Update sent by email' : 'Update is on the event page' });
    setForm(EMPTY);
    load();
  };
  const remove = async (id: string) => {
    const result = await deleteEventUpdate(id).catch(() => null);
    if (result?.success) load();
    else toast({ title: 'The update was not deleted', variant: 'destructive' });
  };

  return (
    <section className="space-y-6">
      <form onSubmit={send} className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="text-title text-notion-ink">Write an update</h2>
          <p className="mt-1 text-caption text-notion-ink-muted">It stays on the event page.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <div className="space-y-1.5"><Label htmlFor="update-title">Title</Label><Input id="update-title" required maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="update-type">Kind</Label>
            <Select value={form.type} onValueChange={(type) => setForm({ ...form, type })}>
              <SelectTrigger id="update-type"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="update-text">Text</Label><Textarea id="update-text" required maxLength={5000} rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-body-sm"><Checkbox checked={form.sendEmail} onCheckedChange={(checked) => setForm({ ...form, sendEmail: checked === true })} />Also email everyone who registered</label>
        <Button type="submit" disabled={busy || !form.title.trim() || !form.content.trim()}>{busy ? 'Sending' : form.sendEmail ? 'Publish and email' : 'Publish'}</Button>
      </form>

      {failed ? <LoadError what="the updates" onRetry={load} /> : updates.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {updates.map((update) => (
            <li key={update.id} className="flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <h3 className="text-body-sm font-medium text-notion-ink">{update.title}</h3>
                <p className="mt-0.5 line-clamp-2 text-body-sm text-notion-ink-secondary">{update.content}</p>
                <p className="mt-1 text-caption text-notion-ink-muted">{TYPES[update.type] ?? 'News'}, {format(new Date(update.createdAt), 'd MMM, HH:mm')}{update.sendEmail ? ', emailed' : ''}</p>
              </div>
              <ConfirmButton size="sm" variant="ghost" title="Delete this update?" description="It disappears from the event page. Emails that were sent stay sent." action="Delete" onConfirm={() => remove(update.id)}>Delete</ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
