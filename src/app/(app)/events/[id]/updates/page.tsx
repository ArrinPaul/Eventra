import type { Metadata } from 'next';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { AnnouncementManager } from '@/features/organizer/announcement-manager';
import { EventUpdatesManager } from '@/features/organizer/event-updates-manager';

export const metadata: Metadata = { title: 'Updates' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <EventToolPage eventId={id} title="Updates" description="Tell your guests what has changed">
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <EventUpdatesManager eventId={id} />
        <AnnouncementManager eventId={id} />
      </div>
    </EventToolPage>
  );
}
