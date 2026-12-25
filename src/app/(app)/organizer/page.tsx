import type { Metadata } from 'next';
import Link from 'next/link';
import { getManagedEvents } from '@/app/actions/events';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ManagedEvents } from '@/features/dashboard/managed-events';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function OrganizerPage() {
  await requirePermissionOrRedirect('run_events');
  const events = await getManagedEvents();
  return (
    <>
      <PageHeader title="Your events" description="Everything you run">
        <Button asChild><Link href="/events/create">Create an event</Link></Button>
      </PageHeader>
      <ManagedEvents events={events} />
    </>
  );
}
