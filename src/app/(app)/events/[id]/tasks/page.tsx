import type { Metadata } from 'next';
import { EventToolPage } from '@/components/layout/event-tool-page';
import { KanbanBoard } from '@/features/organizer/kanban-board';

export const metadata: Metadata = { title: 'Tasks' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <EventToolPage eventId={id} title="Tasks" description="What has to be done before the event">
      <KanbanBoard eventId={id} />
    </EventToolPage>
  );
}
