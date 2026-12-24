import type { Metadata } from 'next';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { MediaModerationClient } from '@/features/organizer/media-moderation-client';

export const metadata: Metadata = { title: 'Photos' };

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return (
    <EventToolPage eventId={eventId} title="Photos" description="Guests only see a photo after you approve it">
      <MediaModerationClient eventId={eventId} />
    </EventToolPage>
  );
}
