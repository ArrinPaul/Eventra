import MyTicketsClient from '@/features/ticketing/my-tickets-client';
import { Metadata } from 'next';
import { getUserRegistrations } from '@/app/actions/registrations';
import { refreshExpiredTicketStatuses } from '@/lib/ticket-status';

export const metadata: Metadata = {
  title: 'My tickets',
  description: 'Your tickets and entry codes.',
};

export default async function TicketsPage() {
  // Refresh statuses before showing to ensure 'expired' is accurate
  // Gracefully handle if DB is unavailable (e.g., during build)
  try {
    await refreshExpiredTicketStatuses();
  } catch (error) {
    console.warn('Could not refresh ticket statuses (DB may be unavailable):', error);
  }
  
  const registrations = await getUserRegistrations();
  
  return <MyTicketsClient registrations={registrations} />;
}

