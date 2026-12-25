import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getEventMap } from '@/app/actions/event-maps';
import { getEventById } from '@/app/actions/events';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { EventMapViewer } from '@/features/map/event-map-viewer';
import { auth } from '@/lib/auth';

export const metadata: Metadata = { title: 'Venue map' };

export default async function EventMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [event, map, { userId }] = await Promise.all([getEventById(id), getEventMap(id), auth()]);
  if (!event) notFound();
  const canEdit = event.organizerId === userId || event.coOrganizerIds?.includes(userId ?? '');

  return (
    <>
      <PageHeader title="Venue map" description={map ? 'Choose where you are and where you want to go' : undefined} back={{ href: `/events/${id}`, label: event.title }}>
        {canEdit && <Button asChild variant="outline"><Link href={`/events/${id}/map/edit`}>{map ? 'Edit the map' : 'Add a map'}</Link></Button>}
      </PageHeader>
      {map ? (
        <EventMapViewer
          map={{
            imageUrl: map.imageUrl,
            imageWidth: map.imageWidth,
            imageHeight: map.imageHeight,
            edges: Array.isArray(map.edges) ? (map.edges as { from: string; to: string }[]) : [],
            nodes: map.nodes.map((n) => ({ id: n.id, name: n.name, description: n.description || null, category: n.category || 'location', x: Number(n.x), y: Number(n.y) })),
          }}
        />
      ) : (
        <EmptyState title="No map yet" description={canEdit ? 'Upload a floor plan and mark the rooms, so people can find their way.' : 'The organizer has not added one. The address is on the event page.'} />
      )}
    </>
  );
}
