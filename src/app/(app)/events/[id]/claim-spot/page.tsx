import { getEventById } from '@/app/actions/events';
import { processWaitlistReservations } from '@/app/actions/registrations';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { WaitlistClaimClient } from '@/features/events/waitlist-claim-client';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { waitlist } from '@/lib/db/schema';
import { and, eq } from 'drizzle-orm';

export default async function ClaimWaitlistSpotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();

  // A reservation is always tied to a real, authenticated user — there is no
  // meaningful "guest" claim, so send unauthenticated visitors to sign in
  // rather than querying with a placeholder sentinel id.
  if (!userId) {
    redirect(`/login?redirect_url=${encodeURIComponent(`/events/${id}/claim-spot`)}`);
  }

  // 1. Run cleanup for the event before checking
  await processWaitlistReservations(id);

  const event = await getEventById(id);
  if (!event) notFound();

  // 2. Check if user has a valid reservation
  const reservation = await db.query.waitlist.findFirst({
    where: and(
      eq(waitlist.eventId, id),
      eq(waitlist.userId, userId),
      eq(waitlist.status, 'reserved')
    )
  });

  if (!reservation?.expiresAt) {
    return <EmptyState title="No seat is held for you" description="The time may have run out. You can join the waitlist again from the event page." actionLabel="Back to the event" actionHref={`/events/${id}`} />;
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="A seat opened up" description={event.title} back={{ href: `/events/${id}`, label: 'The event' }} />
      <WaitlistClaimClient eventId={id} expiresAt={reservation.expiresAt.toISOString()} />
    </div>
  );
}
