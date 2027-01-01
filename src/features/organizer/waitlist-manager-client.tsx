'use client';

import { useCallback, useEffect, useState } from 'react';
import { getWaitlistForEvent, manualPromoteAttendee } from '@/app/actions/waitlist';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Person } from '@/components/shared/person';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

type Entry = Awaited<ReturnType<typeof getWaitlistForEvent>>[number];

export function WaitlistManagerClient({ eventId, freeSeats }: { eventId: string; freeSeats: number }) {
  const { toast } = useToast();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    getWaitlistForEvent(eventId).then(setEntries).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const offer = async (userId: string) => {
    setBusy(userId);
    try {
      await manualPromoteAttendee(eventId, userId);
      toast({ title: 'Seat offered', description: 'They have 24 hours to take it.' });
      load();
    } catch (error: any) {
      toast({ title: 'The seat was not offered', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(null);
  };

  if (failed) return <LoadError what="the waitlist" onRetry={load} />;
  if (!entries) return <Skeleton className="h-48 rounded-xl" />;
  if (entries.length === 0) return <EmptyState title="Nobody is waiting" description="When the event is full, people can join a waitlist. Free seats go to the first in line by themselves." />;

  return (
    <>
      <p className="mb-3 text-body-sm text-notion-ink-secondary">{entries.filter((e) => e.status === 'waiting').length} waiting, {freeSeats} free {freeSeats === 1 ? 'seat' : 'seats'}. Free seats go to the first in line by themselves.</p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center gap-3 p-4">
            <span className="tabular w-6 shrink-0 font-mono text-caption text-notion-ink-muted">{entry.position}</span>
            <div className="min-w-0 flex-1"><Person name={entry.user.name} image={entry.user.image} detail={entry.user.email} /></div>
            {entry.status === 'waiting'
              ? <Button size="sm" variant="outline" onClick={() => offer(entry.user.id)} disabled={busy !== null}>Offer a seat</Button>
              : <Badge variant="secondary">{['reserved', 'promoted'].includes(entry.status) ? 'Seat offered' : entry.status}</Badge>}
          </li>
        ))}
      </ul>
    </>
  );
}
