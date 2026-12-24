import type { Metadata } from 'next';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { ReportGenerator } from '@/features/organizer/report-generator';

export const metadata: Metadata = { title: 'Report' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <EventToolPage eventId={id} title="Report" description="A written summary of how the event went">
      <ReportGenerator eventId={id} />
    </EventToolPage>
  );
}
