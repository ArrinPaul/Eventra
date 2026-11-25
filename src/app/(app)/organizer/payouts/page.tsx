import PayoutsClient from '@/features/organizer/payouts-client';
import { requireRoleOrRedirect } from '@/lib/auth-utils';

export const metadata = {
  title: 'Revenue & Payouts | Eventra',
  description: 'Manage event ticketing revenue splits and bank payouts.',
};

export default async function OrganizerPayoutsPage() {
  await requireRoleOrRedirect(['organizer', 'admin']);
  return <PayoutsClient />;
}
