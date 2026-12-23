'use server';

import { db } from '@/lib/db';
import { eventFeedback, events, users, tickets } from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { requireAuth, validateEventOwnership } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';
import { 
  calculateNps, 
  calculateFeedbackAverages, 
  shouldPromptFeedback,
  FeedbackRecord 
} from '@/core/utils/nps-analytics';

/**
 * Check if the logged-in user should see the post-event survey prompt
 */
export async function checkUserFeedbackEligibility(eventId: string) {
  try {
    const user = await requireAuth();

    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId as any),
    });

    if (!event) return { shouldPrompt: false };

    const ticket = await db.query.tickets.findFirst({
      where: and(
        eq(tickets.eventId, eventId as any),
        eq(tickets.userId, user.id)
      ),
    });

    if (!ticket) return { shouldPrompt: false };

    const existingFeedback = await db.query.eventFeedback.findFirst({
      where: and(
        eq(eventFeedback.eventId, eventId as any),
        eq(eventFeedback.userId, user.id)
      ),
    });

    const isEligible = shouldPromptFeedback(
      { startDate: event.startDate, endDate: event.endDate, status: event.status },
      !!ticket,
      !!existingFeedback
    );

    return {
      shouldPrompt: isEligible,
      hasSubmitted: !!existingFeedback,
      eventTitle: event.title,
    };
  } catch {
    return { shouldPrompt: false };
  }
}

/**
 * Get comprehensive NPS and Feedback summary for Organizers
 */
export async function getEventNpsAndFeedback(eventId: string) {
  try {
    const user = await requireAuth();
    await validateEventOwnership(eventId);

    const feedbacks = await db.query.eventFeedback.findMany({
      where: eq(eventFeedback.eventId, eventId as any),
      with: {
        user: { columns: { name: true, role: true } },
      },
      orderBy: [desc(eventFeedback.createdAt)],
    });

    const feedbackRecords: FeedbackRecord[] = feedbacks.map((f) => ({
      rating: f.rating,
      npsScore: f.npsScore,
      venueRating: f.venueRating,
      contentRating: f.contentRating,
      organizationRating: f.organizationRating,
      comment: f.comment,
      highlight: f.highlight,
      improvement: f.improvement,
      allowTestimonial: f.allowTestimonial,
    }));

    const npsSummary = calculateNps(feedbackRecords);
    const averages = calculateFeedbackAverages(feedbackRecords);

    // The survey promises anonymity unless the person allows a testimonial.
    const anonymous = feedbacks.map(({ user: _user, userId: _userId, ...f }) => f);

    const testimonials = feedbacks
      .filter((f) => f.allowTestimonial && (f.comment || f.highlight))
      .map((f) => ({
        id: f.id,
        userName: f.user?.name || 'Verified Attendee',
        userRole: f.user?.role,
        rating: f.rating,
        quote: f.highlight || f.comment,
        createdAt: f.createdAt,
      }));

    return {
      success: true,
      feedbacks: anonymous,
      npsSummary,
      averages,
      testimonials,
    };
  } catch (error: any) {
    logger.error('Failed to get event feedback summary:', error);
    return { success: false, error: error.message };
  }
}
