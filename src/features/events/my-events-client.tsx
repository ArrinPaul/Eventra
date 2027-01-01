'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { X } from 'lucide-react';
import { toggleSavedEvent } from '@/app/actions/saved-events';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { EventCover } from '@/components/shared/event-cover';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { venueOf } from '@/core/utils/event-place';
import { useToast } from '@/hooks/use-toast';
import type { EventraEvent } from '@/types';

interface MyEventsClientProps {
  registered: EventraEvent[];
  saved: EventraEvent[];
}

const startOf = (event: EventraEvent) => new Date(event.startDate).getTime();
const endOf = (event: EventraEvent) => new Date(event.endDate).getTime();

export default function MyEventsClient({ registered, saved: savedAtFirst }: MyEventsClientProps) {
  const [saved, setSaved] = useState(savedAtFirst);
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const now = Date.now();

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', empty: 'You have no upcoming events', events: registered.filter((e) => endOf(e) >= now).sort((a, b) => startOf(a) - startOf(b)) },
    { id: 'past', label: 'Past', empty: 'Events you went to show up here', events: registered.filter((e) => endOf(e) < now).sort((a, b) => startOf(b) - startOf(a)) },
    { id: 'saved', label: 'Saved', empty: 'Press Save on an event to keep it here', events: saved },
  ] as const;

  const remove = async (eventId: string) => {
    try {
      await toggleSavedEvent(eventId);
      setSaved((all) => all.filter((event) => event.id !== eventId));
    } catch {
      toast({ title: 'The event was not removed', variant: 'destructive' });
    }
  };

  return (
    <>
      <PageHeader title="My events">
        <Input type="search" aria-label="Search my events" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:w-56" />
      </PageHeader>
      <Tabs defaultValue="upcoming">
        <TabsList>
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>{tab.label}<span className="font-mono text-xs text-notion-ink-faint">{tab.events.length}</span></TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((tab) => {
          const shown = tab.events.filter((event) => event.title.toLowerCase().includes(search.toLowerCase()));
          return (
            <TabsContent key={tab.id} value={tab.id}>
              {shown.length === 0 ? (
                <EmptyState title={search ? 'No event matches' : tab.empty} actionLabel={search || tab.id === 'past' ? undefined : 'Explore events'} actionHref="/explore" />
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                  {shown.map((event) => (
                    <li key={event.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                      <EventCover event={event} className="h-20 w-full shrink-0 rounded-md sm:w-32" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-mono text-xs text-notion-ink-muted">{format(new Date(event.startDate), 'EEE d MMM yyyy, HH:mm')}</p>
                          {startOf(event) <= now && endOf(event) >= now && <Badge variant="sticker">On now</Badge>}
                        </div>
                        <Link href={`/events/${event.id}`} className="mt-1 block truncate text-title text-notion-ink hover:underline hover:underline-offset-4">{event.title}</Link>
                        <p className="truncate text-caption text-notion-ink-muted">{venueOf(event.location)}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {tab.id === 'upcoming' && <Button asChild size="sm" variant="outline"><Link href={`/tickets?event=${event.id}`}>Show ticket</Link></Button>}
                        {tab.id === 'past' && (
                          <>
                            <Button asChild size="sm" variant="outline"><Link href={`/events/${event.id}/feedback`}>Give feedback</Link></Button>
                            <Button asChild size="sm" variant="ghost"><Link href={`/events/${event.id}#photos`}>Photos</Link></Button>
                            <Button asChild size="sm" variant="ghost"><Link href="/certificates">Certificate</Link></Button>
                          </>
                        )}
                        {tab.id === 'saved' && (
                          <>
                            <Button asChild size="sm" variant="outline"><Link href={`/events/${event.id}`}>Register</Link></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(event.id)} aria-label={`Remove ${event.title}`}><X /></Button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </>
  );
}
