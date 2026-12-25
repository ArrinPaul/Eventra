import type { Metadata } from 'next';
import { getManagedEvents } from '@/app/actions/events';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { EventPicker } from '@/components/shared/event-picker';
import { SponsorsManager } from '@/features/organizer/sponsors-manager';
import { nextEvent } from '@/core/utils/next-event';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Sponsors' };

export default async function Page({ searchParams }: { searchParams: Promise<{ eventId?: string }> }) {
  await requirePermissionOrRedirect('run_events');
  const { eventId } = await searchParams;
  const events = await getManagedEvents();
  const event = events.find((e) => e.id === eventId) ?? nextEvent(events);

  return (
    <>
      <div className="print:hidden">
        <PageHeader title="Sponsors" description="Companies shown on the event page, and the people who want to hear from them">
          {event && <EventPicker events={events.map(({ id, title }) => ({ id, title }))} value={event.id} />}
        </PageHeader>
      </div>
      {event ? <SponsorsManager key={event.id} eventId={event.id} /> : <EmptyState title="You have no events yet" actionLabel="Create an event" actionHref="/events/create" />}
    </>
  );
}
