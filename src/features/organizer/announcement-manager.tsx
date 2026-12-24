'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { createAnnouncement, deactivateAnnouncement, listAnnouncements } from '@/app/actions/organizer-tools';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

const TYPES = { info: 'Good to know', warning: 'Important', urgent: 'Urgent' };
const HOURS: Record<string, string> = { '1': '1 hour', '6': '6 hours', '24': '1 day', '72': '3 days', '168': '1 week' };
type Notice = Awaited<ReturnType<typeof listAnnouncements>>[number];

/** Short notices at the top of the event page that go away by themselves. */
export function AnnouncementManager({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [content, setContent] = useState('');
  const [type, setType] = useState<keyof typeof TYPES>('info');
  const [hours, setHours] = useState('24');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listAnnouncements(eventId)
      .then((rows) => setNotices(rows.filter((r) => r.active && (!r.expiresAt || r.expiresAt > Date.now()))))
      .catch(() => {});
  }, [eventId]);
  useEffect(load, [load]);

  const run = async (work: () => Promise<{ success: boolean }>, done: string) => {
    setBusy(true);
    const result = await work().catch(() => null);
    setBusy(false);
    toast(result?.success ? { title: done } : { title: 'That did not work', variant: 'destructive' });
    if (result?.success) load();
    return !!result?.success;
  };
  const show = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => createAnnouncement({ eventId, content: content.trim(), type, expiresHours: Number(hours) }), 'Notice is on the event page')) setContent('');
  };

  return (
    <section className="space-y-6">
      <form onSubmit={show} className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="text-title text-notion-ink">Show a notice</h2>
          <p className="mt-1 text-caption text-notion-ink-muted">One line at the top of the event page, for things like a room change. Guests also get a notification.</p>
        </div>
        <div className="space-y-1.5"><Label htmlFor="notice">Notice</Label><Textarea id="notice" required maxLength={300} rows={2} value={content} onChange={(e) => setContent(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="notice-type">Kind</Label>
            <Select value={type} onValueChange={(value) => setType(value as keyof typeof TYPES)}>
              <SelectTrigger id="notice-type"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(TYPES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notice-hours">Show it for</Label>
            <Select value={hours} onValueChange={setHours}>
              <SelectTrigger id="notice-hours"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(HOURS).sort(([a], [b]) => Number(a) - Number(b)).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <Button type="submit" variant="outline" disabled={busy || !content.trim()}>Show notice</Button>
      </form>
      {notices.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {notices.map((notice) => (
            <li key={notice.id} className="flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-body-sm text-notion-ink">{notice.content}</p>
                <p className="mt-1 text-caption text-notion-ink-muted">{TYPES[notice.type]}{notice.expiresAt ? `, until ${format(notice.expiresAt, 'd MMM, HH:mm')}` : ''}</p>
              </div>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => deactivateAnnouncement(notice.id), 'Notice taken down')}>Take down</Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
