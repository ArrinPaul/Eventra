import { getEventById } from '@/app/actions/events';
import { CollabManagerClient } from '@/features/organizer/collab-manager-client';
import { notFound } from 'next/navigation';

export default async function EventCollabPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const event = await getEventById(eventId);
  if (!event) notFound();

  return (
    <div className="container py-8">
      <CollabManagerClient 
        eventId={eventId} 
        eventTitle={event.title}
      />
    </div>
  );
}
