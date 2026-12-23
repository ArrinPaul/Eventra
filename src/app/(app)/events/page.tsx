import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth-utils';

/** Organizers keep their events on the dashboard; everyone else browses. */
export default async function EventsPage() {
  const { role } = await requireAuth();
  redirect(role === 'organizer' || role === 'admin' ? '/organizer' : '/explore');
}
