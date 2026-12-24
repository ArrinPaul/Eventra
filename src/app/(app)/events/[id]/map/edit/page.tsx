import type { Metadata } from 'next';
import { getEventMap, type MapEdge } from '@/app/actions/event-maps';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { EventMapEditor } from '@/features/map/event-map-editor';

export const metadata: Metadata = { title: 'Venue map' };

export default async function EditMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const map = await getEventMap(id);
  return (
    <EventToolPage eventId={id} title="Venue map" description="Mark the rooms and the ways between them. Guests see the shortest way.">
      <EventMapEditor
        eventId={id}
        existingMap={map && {
          imageUrl: map.imageUrl,
          imageWidth: map.imageWidth,
          imageHeight: map.imageHeight,
          edges: Array.isArray(map.edges) ? (map.edges as MapEdge[]) : [],
          nodes: map.nodes.map((n) => ({ id: n.id, name: n.name, description: n.description || null, category: n.category || 'location', x: Number(n.x), y: Number(n.y), icon: n.icon || 'L', color: n.color || '#16120E' })),
        }}
      />
    </EventToolPage>
  );
}
