'use client';

import { useCallback, useEffect, useState } from 'react';
import { getUserByEmail, getUsersByIds, type AdminUserRow } from '@/app/actions/admin';
import { getEventById, updateEvent } from '@/app/actions/events';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { LoadError } from '@/components/shared/load-error';
import { Person } from '@/components/shared/person';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

export function CoOrganizerManager({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [people, setPeople] = useState<AdminUserRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setPeople(await getUsersByIds((await getEventById(eventId))?.coOrganizerIds ?? []));
    } catch {
      setFailed(true);
    }
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  /** Starts from the saved list each time, so two changes in a row do not undo each other. */
  const change = async (edit: (ids: string[]) => string[], done: string) => {
    setBusy(true);
    try {
      const event = await getEventById(eventId);
      if (!event) throw new Error('Event not found');
      const result = await updateEvent(eventId, { coOrganizerIds: edit(event.coOrganizerIds ?? []) });
      if (!result.success) throw new Error(result.error);
      toast({ title: done });
      await load();
    } catch (error: any) {
      toast({ title: 'That did not work', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(false);
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = await getUserByEmail(email.trim()).catch(() => null);
    if (!user) return toast({ title: 'No account with this email', description: 'They need to sign up to Eventra first.', variant: 'destructive' });
    if (people?.some((p) => p.id === user.id)) return toast({ title: 'Already a co-organizer' });
    await change((ids) => [...new Set([...ids, user.id])], `${user.name ?? 'They'} can now run this event`);
    setEmail('');
  };

  return (
    <section>
      <h2 className="text-h3 text-notion-ink">Co-organizers</h2>
      <p className="mt-1 text-body-sm text-notion-ink-secondary">They can change everything about this event, like you.</p>
      <form onSubmit={add} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5"><Label htmlFor="co-email">Email</Label><Input id="co-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <Button type="submit" disabled={busy}>Add</Button>
      </form>
      <div className="mt-5">
        {failed ? <LoadError what="the co-organizers" onRetry={load} /> : !people ? <Skeleton className="h-16 rounded-xl" /> : people.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-5 text-body-sm text-notion-ink-muted">No co-organizers yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1"><Person name={person.name} image={person.image} detail={person.email} /></div>
                <ConfirmButton size="sm" variant="ghost" disabled={busy} title={`Remove ${person.name ?? person.email}?`} description="They can no longer change this event." action="Remove" onConfirm={() => change((ids) => ids.filter((id) => id !== person.id), 'Removed')}>Remove</ConfirmButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
