import { getUserRegistrations } from '@/app/actions/registrations';
import { getSavedEvents } from '@/app/actions/saved-events';
import MyEventsClient from '@/features/events/my-events-client';

export const metadata = {
  title: 'My Events | Eventra',
  description: 'Your upcoming, past and saved events.',
};

export default async function MyEventsPage() {
  const [registrations, saved] = await Promise.all([getUserRegistrations(), getSavedEvents()]);
  const registered = registrations
    .filter(({ ticket }) => ticket.status !== 'cancelled')
    .map(({ event: { embedding: _embedding, ...event } }) => event);
  return <MyEventsClient registered={registered as any} saved={saved as any} />;
}
