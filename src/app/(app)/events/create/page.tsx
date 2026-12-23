import { EventForm } from '@/features/events/event-form';
import { requireRoleOrRedirect } from '@/lib/auth-utils';

export const metadata = {
  title: 'Create Event | Eventra',
  description: 'Set up a new event and publish it when you are ready.',
};

export default async function CreateEventPage() {
  await requireRoleOrRedirect(['organizer', 'admin']);
  return (
    <div className="container max-w-3xl space-y-8 py-12">
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">Create an event</h1>
        <p className="text-muted-foreground">Save it as a draft first, or publish it right away.</p>
      </div>
      <EventForm event={null} />
    </div>
  );
}
