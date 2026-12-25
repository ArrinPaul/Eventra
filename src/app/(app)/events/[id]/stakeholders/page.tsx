import type { Metadata } from 'next';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { StakeholderManager } from '@/features/organizer/stakeholder-manager';

export const metadata: Metadata = { title: 'Partners' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <EventToolPage eventId={id} title="Partners" description="Speakers, suppliers and others you work with. Only your team sees this list.">
      <StakeholderManager eventId={id} />
    </EventToolPage>
  );
}
