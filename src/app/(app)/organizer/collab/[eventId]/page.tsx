import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEventById } from '@/app/actions/events';
import { EventToolsNav } from '@/components/layout/event-tools-nav';
import { PageHeader } from '@/components/layout/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CoOrganizerManager } from '@/features/organizer/co-organizer-manager';
import { GuestListManagerClient } from '@/features/organizer/guest-list-manager-client';
import { StaffManagerClient } from '@/features/organizer/staff-manager-client';
import { WaitlistManagerClient } from '@/features/organizer/waitlist-manager-client';
import { validateEventOwnership } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Team and guests' };

export default async function TeamAndGuestsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await validateEventOwnership(eventId).catch(() => null);
  const event = user && (await getEventById(eventId));
  if (!event) notFound();
  const owner = event.organizerId === user.id || user.role === 'admin';

  return (
    <>
      <PageHeader title="Team and guests" back={{ href: `/events/${eventId}`, label: event.title }} />
      <EventToolsNav eventId={eventId} />
      <Tabs defaultValue="guests">
        <TabsList>
          <TabsTrigger value="guests">Guests</TabsTrigger>
          <TabsTrigger value="waitlist">Waitlist</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
        </TabsList>
        <TabsContent value="guests"><GuestListManagerClient eventId={eventId} eventTitle={event.title} /></TabsContent>
        <TabsContent value="waitlist"><WaitlistManagerClient eventId={eventId} freeSeats={Math.max(0, event.capacity - (event.registeredCount ?? 0))} /></TabsContent>
        <TabsContent value="team" className="space-y-10">
          <StaffManagerClient eventId={eventId} />
          {owner && <CoOrganizerManager eventId={eventId} />}
        </TabsContent>
      </Tabs>
    </>
  );
}
