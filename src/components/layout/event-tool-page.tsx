import { notFound } from 'next/navigation';
import { getEventById } from '@/app/actions/events';
import { EventToolsNav } from '@/components/layout/event-tools-nav';
import { PageHeader } from '@/components/layout/page-header';
import { validateEventOwnership } from '@/lib/auth-utils';

/** Frame of every page for running one event. Only the people who run it get past it. */
export async function EventToolPage({ eventId, title, description, children }: { eventId: string; title: string; description?: string; children: React.ReactNode }) {
  const allowed = await validateEventOwnership(eventId).then(() => true, () => false);
  const event = allowed && (await getEventById(eventId));
  if (!event) notFound();
  return (
    <>
      <PageHeader title={title} description={description} back={{ href: `/events/${eventId}`, label: event.title }} />
      <EventToolsNav eventId={eventId} />
      {children}
    </>
  );
}
