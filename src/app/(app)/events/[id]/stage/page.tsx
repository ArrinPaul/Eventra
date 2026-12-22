import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import { getEventById } from '@/app/actions/events';
import { getRegistrationStatus } from '@/app/actions/registrations';
import { canAccessEventManagement, requireAuth } from '@/lib/auth-utils';
import { signTicket } from '@/core/utils/crypto';
import LiveStageClient from '@/features/stage/live-stage-client';

export default async function EventStagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEventById(id);

  if (!event) {
    notFound();
  }

  const user = await requireAuth();
  const isHost = await canAccessEventManagement(user.id, id);
  if (!isHost) {
    const ticket = await getRegistrationStatus(id);
    if (!ticket || ticket.status === 'cancelled') redirect(`/events/${id}`);
  }

  return <LiveStageClient event={event as any} isHost={isHost} channel={`stage:${signTicket(`stage:${id}`)}`} />;
}
