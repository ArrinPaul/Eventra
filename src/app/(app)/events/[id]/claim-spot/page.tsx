import { getEventById } from '@/app/actions/events';
import { processWaitlistReservations } from '@/app/actions/registrations';
import { WaitlistClaimClient } from '@/features/events/waitlist-claim-client';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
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

  if (!reservation) {
    return (
      <div className="container py-20 text-center text-foreground">
        <h1 className="text-2xl font-bold">No Reservation Found</h1>
        <p className="text-muted-foreground mt-2">You don't have an active waitlist reservation for this event or it has already expired.</p>
      </div>
    );
  }

  return (
    <div className="container py-20">
      <WaitlistClaimClient 
        eventId={id} 
        eventTitle={event.title} 
        reservation={{ expiresAt: reservation.expiresAt! }} 
      />
    </div>
  );
}
