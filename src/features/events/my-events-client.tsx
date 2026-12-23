'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toggleSavedEvent } from '@/app/actions/saved-events';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MyEventCard } from '@/features/events/my-event-card';
import { useToast } from '@/hooks/use-toast';
import type { EventraEvent } from '@/types';

interface MyEventsClientProps {
  registered: EventraEvent[];
  saved: EventraEvent[];
}

export default function MyEventsClient({ registered, saved }: MyEventsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [search, setSearch] = useState('');

  const matches = (event: EventraEvent) => event.title.toLowerCase().includes(search.toLowerCase());
  const hasEnded = (event: EventraEvent) => new Date(event.endDate) < new Date();
  const startTime = (event: EventraEvent) => new Date(event.startDate).getTime();

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', empty: 'You have no upcoming events.', events: registered.filter((e) => !hasEnded(e)).sort((a, b) => startTime(a) - startTime(b)) },
    { id: 'past', label: 'Past', empty: 'Events you attended will show up here.', events: registered.filter(hasEnded).sort((a, b) => startTime(b) - startTime(a)) },
    { id: 'wishlist', label: 'Saved', empty: 'Press Save on an event to keep it here.', events: saved },
  ] as const;

  const handleRemove = async (eventId: string) => {
    try {
      await toggleSavedEvent(eventId);
      router.refresh();
    } catch {
      toast({ title: 'The event was not removed', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-4xl font-bold tracking-tight">My events</h1>
        <Input aria-label="Search my events" placeholder="Search my events" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-xs" />
      </div>
      <Tabs defaultValue="upcoming" className="space-y-6">
        <TabsList>
          {tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id}>{tab.label} ({tab.events.length})</TabsTrigger>)}
        </TabsList>
        {tabs.map((tab) => {
          const shown = tab.events.filter(matches);
          return (
            <TabsContent key={tab.id} value={tab.id}>
              {shown.length > 0 ? (
                <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {shown.map((event) => <MyEventCard key={event.id} event={event} variant={tab.id} onRemoveWishlist={handleRemove} />)}
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-dashed border-border p-16 text-center">
                  <p className="text-muted-foreground">{search ? 'No event matches your search.' : tab.empty}</p>
                  {tab.id !== 'past' && <Button asChild variant="outline"><Link href="/explore">Explore events</Link></Button>}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
