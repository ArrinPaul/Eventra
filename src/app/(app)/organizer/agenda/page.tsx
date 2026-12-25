import type { Metadata } from 'next';
import { getManagedEvents } from '@/app/actions/events';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { EventPicker } from '@/components/shared/event-picker';
import { AgendaManager } from '@/features/organizer/agenda-manager';
import { nextEvent } from '@/core/utils/next-event';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Sessions' };

export default async function Page({ searchParams }: { searchParams: Promise<{ eventId?: string }> }) {
  await requirePermissionOrRedirect('run_events');
  const { eventId } = await searchParams;
  const events = await getManagedEvents();
  const event = events.find((e) => e.id === eventId) ?? nextEvent(events);

  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Sessions" description="The talks and workshops at your event">
          {event && <EventPicker events={events.map(({ id, title }) => ({ id, title }))} value={event.id} />}
        </PageHeader>
      </div>
      {event ? <AgendaManager key={event.id} eventId={event.id} eventStart={event.startDate.toISOString()} /> : <EmptyState title="You have no events yet" actionLabel="Create an event" actionHref="/events/create" />}
    </>
  );
}
