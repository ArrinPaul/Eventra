'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRefresh } from '@/hooks/use-refresh';
import { format } from 'date-fns';
import { MoreHorizontal } from 'lucide-react';
import { cloneEvent, deleteEvent, type getManagedEvents } from '@/app/actions/events';
import { EmptyState } from '@/components/shared/empty-state';
import { EventCover } from '@/components/shared/event-cover';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';

type ManagedEvent = Awaited<ReturnType<typeof getManagedEvents>>[number];

const groupOf = (event: ManagedEvent) =>
  event.status === 'draft' ? 'drafts' : event.status === 'cancelled' || event.status === 'completed' || new Date(event.endDate) < new Date() ? 'past' : 'next';
const GROUPS = { next: 'Coming up', drafts: 'Drafts', past: 'Past' };
const EMPTY = { next: 'Nothing coming up', drafts: 'No drafts', past: 'No past events yet' };

export function ManagedEvents({ events }: { events: ManagedEvent[] }) {
  const router = useRouter();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [group, setGroup] = useState<keyof typeof GROUPS>('next');
  const [deleting, setDeleting] = useState<ManagedEvent | null>(null);

  const copy = async (event: ManagedEvent) => {
    const result = await cloneEvent(event.id).catch(() => null);
    if (result?.success && result.id) router.push(`/events/${result.id}/edit`);
    else toast({ title: 'The event was not copied', variant: 'destructive' });
  };
  const remove = async (event: ManagedEvent) => {
    const result = await deleteEvent(event.id).catch(() => null);
    if (!result?.success) return toast({ title: 'The event was not deleted', description: result?.error, variant: 'destructive' });
    toast({ title: result.cancelled ? 'Event cancelled. Guests were told.' : 'Event deleted' });
    refresh();
  };

  if (events.length === 0) return <EmptyState title="No events yet" description="Create your first one. You can keep it as a draft until it is ready." actionLabel="Create an event" actionHref="/events/create" />;

  const inGroup = (name: string) => events.filter((e) => groupOf(e) === name);
  // Soonest first for what is still to come. The list arrives newest first.
  const shown = group === 'past' ? inGroup(group) : inGroup(group).reverse();

  return (
    <>
      <Tabs value={group} onValueChange={(value) => setGroup(value as keyof typeof GROUPS)} className="mb-5">
        <TabsList>{Object.entries(GROUPS).map(([value, label]) => <TabsTrigger key={value} value={value}>{label} <span className="tabular ml-1.5 font-mono text-caption text-notion-ink-muted">{inGroup(value).length}</span></TabsTrigger>)}</TabsList>
      </Tabs>

      {shown.length === 0 ? <EmptyState title={EMPTY[group]} /> : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {shown.map((event) => (
            <li key={event.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <EventCover event={event} className="hidden h-16 w-24 shrink-0 rounded-md sm:block" />
              <div className="min-w-0 flex-1">
                <Link href={`/events/${event.id}`} className="text-title text-notion-ink hover:underline hover:underline-offset-4">{event.title}</Link>
                <p className="mt-0.5 text-caption text-notion-ink-muted">{format(new Date(event.startDate), 'EEE d MMM yyyy, HH:mm')}</p>
              </div>
              <div className="sm:w-40">
                {event.status === 'cancelled' || event.status === 'suspended' ? <Badge variant="destructive">{event.status === 'cancelled' ? 'Cancelled' : 'Taken down'}</Badge> : (
                  <>
                    <p className="tabular text-caption text-notion-ink-secondary">{event.registeredCount} of {event.capacity} registered</p>
                    <Progress value={Math.min(100, (event.registeredCount / Math.max(1, event.capacity)) * 100)} className="mt-1.5 h-1" aria-label="Seats taken" />
                  </>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button asChild size="sm" variant="outline"><Link href={group === 'drafts' ? `/events/${event.id}/edit` : `/organizer/collab/${event.id}`}>{group === 'drafts' ? 'Edit' : 'Guests'}</Link></Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`More for ${event.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild><Link href={`/events/${event.id}/edit`}>Edit</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href={`/events/${event.id}/tasks`}>Tasks</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href={`/events/${event.id}/updates`}>Send an update</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href={`/events/${event.id}/report`}>Report</Link></DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => copy(event)}>Copy</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onSelect={() => setDeleting(event)}>Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.title}?</AlertDialogTitle>
            <AlertDialogDescription>{deleting?.registeredCount ? `${deleting.registeredCount} people are registered. The event is cancelled and they are told by email.` : 'This cannot be undone.'}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && remove(deleting)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
