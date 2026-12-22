import { notFound, redirect } from 'next/navigation';
import { getEventById } from '@/app/actions/events';
import { getStageRole, requireAuth } from '@/lib/auth-utils';
import LiveStageClient from '@/features/stage/live-stage-client';

export default async function EventStagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEventById(id);

  if (!event) {
    notFound();
  }

  const user = await requireAuth();
  const role = await getStageRole(user.id, id);
  if (!role) redirect(`/events/${id}`);

  return <LiveStageClient event={event as any} isHost={role === 'host'} />;
}
