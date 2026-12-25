import { PageHeader } from '@/components/layout/page-header';
import { EventForm } from '@/features/events/event-form';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata = {
  title: 'Create event',
  description: 'Set up a new event and publish it when you are ready.',
};

export default async function CreateEventPage() {
  await requirePermissionOrRedirect('run_events');
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create an event" description="Save it as a draft first, or publish it right away" back={{ href: '/organizer', label: 'Dashboard' }} />
      <EventForm event={null} />
    </div>
  );
}
