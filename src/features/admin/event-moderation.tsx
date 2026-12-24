'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { listModerationEvents, moderateEventStatus } from '@/app/actions/admin';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

const PAGE = 20;
const STATUS: Record<string, string> = { published: 'Published', active: 'Happening now', draft: 'Draft', completed: 'Over', cancelled: 'Cancelled', suspended: 'Taken down' };
type Row = Awaited<ReturnType<typeof listModerationEvents>>[number];

export function EventModeration() {
  const { toast } = useToast();
  const [status, setStatus] = useState('published');
  const [events, setEvents] = useState<Row[] | null>(null);
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (page: number) => {
    setFailed(false);
    try {
      const rows = await listModerationEvents({ status, page, pageSize: PAGE });
      setEvents((old) => (page === 1 ? rows : [...(old ?? []), ...rows]));
      setMore(rows.length === PAGE);
    } catch {
      setFailed(true);
    }
  }, [status]);
  useEffect(() => { setEvents(null); load(1); }, [load]);

  const change = async (event: Row, action: 'approve' | 'suspend') => {
    const result = await moderateEventStatus(event.id, action).catch(() => null);
    if (!result?.success) return toast({ title: 'That did not work', variant: 'destructive' });
    setEvents((all) => all!.map((e) => (e.id === event.id ? { ...e, status: action === 'approve' ? 'published' : 'suspended' } : e)));
    toast({ title: action === 'approve' ? 'The event is back' : 'The event is taken down' });
  };

  return (
    <>
      <Select value={status} onValueChange={setStatus}>
        <SelectTrigger aria-label="Which events" className="mb-4 w-48"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">All events</SelectItem>{Object.entries(STATUS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
      {failed ? <LoadError what="the events" onRetry={() => load(1)} /> : !events ? <Skeleton className="h-64 rounded-xl" /> : events.length === 0 ? <EmptyState title="No events here" /> : (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <Link href={`/events/${event.id}`} className="text-body-sm font-medium text-notion-ink hover:underline hover:underline-offset-4">{event.title}</Link>
                  <p className="line-clamp-1 text-caption text-notion-ink-muted">{STATUS[event.status] ?? event.status}, {event.category}. {event.description}</p>
                </div>
                {event.status === 'suspended'
                  ? <Button size="sm" variant="outline" onClick={() => change(event, 'approve')}>Put back</Button>
                  : ['published', 'active'].includes(event.status) && (
                    <ConfirmButton size="sm" variant="outline" title={`Take down ${event.title}?`} description="Nobody but the organizer's team can see it until you put it back." action="Take down" onConfirm={() => change(event, 'suspend')}>Take down</ConfirmButton>
                  )}
              </li>
            ))}
          </ul>
          {more && <Button variant="outline" size="sm" className="mt-4" onClick={() => load(Math.floor(events.length / PAGE) + 1)}>Show more</Button>}
        </>
      )}
    </>
  );
}
