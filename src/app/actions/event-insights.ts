'use server';

import { validateEventOwnership } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { events, eventFeedback, tickets } from '@/lib/db/schema';
import { eq, and, ne, sql } from 'drizzle-orm';
import { 
  eventSummarizerFlow, 
  socialMediaPostFlow, 
  aiSentimentAnalysisFlow,
  organizerTaskListFlow
} from '@/lib/ai';
import { reason } from '@/lib/reason';

function sanitizeInsightsError(error: any, fallback: string): string {
  const message = error?.message || '';
  const isBusinessError =
    message.includes('Event not found') ||
    message.includes('Unauthorized');

  return isBusinessError ? message : fallback;
}

type SocialPlatform = 'twitter' | 'linkedin' | 'instagram';

export type PredictiveAttendanceResult = {
  predictedTotal: number;
  showRate: number;
  factors: string[];
};

export type OrganizerTasksResult = {
  success: boolean;
  tasks?: string[];
  error?: string;
};

export type EventSummaryResult = {
  success: boolean;
  summary?: string;
  error?: string;
};

export type SentimentResult = {
  overallSentiment: 'positive' | 'neutral' | 'negative';
  keyThemes: string[];
  averageRating: number;
};

export async function generateSocialMediaPosts(eventId: string): Promise<string[]> {
  // Guard: Owner or admin
  await validateEventOwnership(eventId);

  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId)
    });

    if (!event) throw reason('Event not found');

    const platforms: SocialPlatform[] = ['twitter', 'linkedin', 'instagram'];
    
    const posts = await Promise.all(platforms.map(async (platform) => {
      const { post } = await socialMediaPostFlow({
        eventTitle: event.title,
        platform
      });
      return post;
    }));

    return posts;
  } catch (error) {
    console.error('Social Post AI Error:', error);
    return [];
  }
}

/**
 * Expected turnout, from how many people really came to this organizer's
 * finished events. No history means no prediction, rather than a made-up one.
 */
export async function getPredictiveAttendance(eventId: string): Promise<PredictiveAttendanceResult> {
  await validateEventOwnership(eventId);

  const event = await db.query.events.findFirst({ where: eq(events.id, eventId) });
  if (!event) throw reason('Event not found');

  const [past] = await db
    .select({
      events: sql<number>`count(distinct ${events.id})::int`,
      registered: sql<number>`count(*)::int`,
      came: sql<number>`(count(*) filter (where ${tickets.status} = 'checked-in'))::int`,
    })
    .from(tickets)
    .innerJoin(events, eq(events.id, tickets.eventId))
    .where(and(eq(events.organizerId, event.organizerId), eq(events.status, 'completed'), ne(tickets.status, 'cancelled')));

  if (!past.came) {
    return { predictedTotal: 0, showRate: 0, factors: ['There is no prediction yet. It needs a finished event where you checked people in.'] };
  }
  const showRate = past.came / past.registered;
  return {
    predictedTotal: Math.round(event.registeredCount * showRate),
    showRate,
    factors: [`At your ${past.events} finished events, ${past.came} of ${past.registered} registered people came.`],
  };
}

/**
 * Generate a comprehensive task list for an organizer based on event details
 */
export async function generateOrganizerTasks(eventId: string): Promise<OrganizerTasksResult> {
  await validateEventOwnership(eventId);

  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId)
    });

    if (!event) throw reason('Event not found');

    const result = await organizerTaskListFlow({
      eventTitle: event.title,
      eventDescription: event.description || '',
      eventType: event.category || 'General',
      startDate: event.startDate.toDateString(),
    });

    return { success: true, tasks: result.tasks || [] };
  } catch (error: any) {
    console.error('Task Generation Error:', error);
    return { success: false, error: sanitizeInsightsError(error, 'Failed to generate organizer tasks') };
  }
}

/**
 * Generate a professional After-Action Report (AAR) merging all event data
 */
export async function generateFullEventReport(eventId: string) {
  await validateEventOwnership(eventId);

  try {
    // 1. Fetch Event
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId),
    });
    if (!event) throw reason('Event not found');

    // 2. Fetch Feedback
    const feedbackList = await db
      .select()
      .from(eventFeedback)
      .where(eq(eventFeedback.eventId, eventId));

    const feedbackComments = feedbackList
      .map(f => f.comment)
      .filter(Boolean) as string[];

    // 3. Generate Analysis via AI
    const summary = await eventSummarizerFlow({
      eventTitle: event.title,
      eventDescription: event.description || '',
      attendeeCount: event.registeredCount,
      feedback: feedbackComments,
    });

    const sentiment = feedbackComments.length > 0 
      ? await aiSentimentAnalysisFlow({ feedback: feedbackComments })
      : { overallSentiment: 'neutral', keyThemes: [], averageRating: 0 };

    // 4. Construct the professional report object
    const report = {
      title: `After Action Report: ${event.title}`,
      generatedAt: new Date().toISOString(),
      executiveSummary: summary.summary || 'No summary was written.',
      kpis: {
        totalAttendees: event.registeredCount,
        capacityUtilization: event.capacity > 0 ? (event.registeredCount / event.capacity * 100).toFixed(1) : '0',
        averageRating: feedbackList.length > 0 ? (feedbackList.reduce((acc, f) => acc + f.rating, 0) / feedbackList.length).toFixed(1) : 'N/A'
      },
      sentiment: sentiment,
    };

    return { success: true, report };
  } catch (error: any) {
    console.error('Report Generation Error:', error);
    return { success: false, error: sanitizeInsightsError(error, 'Failed to generate event report') };
  }
}

/**
 * Generate an AI summary for an event based on its details and feedback
 */
export async function generateEventSummary(eventId: string) {
  // Guard: Owner or admin
  await validateEventOwnership(eventId);

  try {
    // 1. Fetch Event Details
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId)
    });

    if (!event) throw reason('Event not found');

    // 2. Fetch Feedback
    const feedbackList = await db
      .select()
      .from(eventFeedback)
      .where(eq(eventFeedback.eventId, eventId));

    const feedbackComments = feedbackList
      .map(f => f.comment)
      .filter(Boolean) as string[];

    // 3. Run Genkit Flow
    try {
      const { summary } = await eventSummarizerFlow({
        eventTitle: event.title,
        eventDescription: event.description || '',
        attendeeCount: event.registeredCount,
        feedback: feedbackComments,
      });

      if (!summary) throw new Error('The AI wrote nothing');

      return {
        success: true, 
        summary 
      } as EventSummaryResult;
    } catch (aiError) {
      console.error('AI Flow Error (Likely missing GEMINI_API_KEY):', aiError);
      return { 
        success: false, 
        error: 'AI services are currently unavailable. Please check API configuration.' 
      } as EventSummaryResult;
    }
  } catch (error: any) {
    console.error('Failed to generate summary:', error);
    return { success: false, error: sanitizeInsightsError(error, 'Failed to generate summary') } as EventSummaryResult;
  }
}

/**
 * Analyze sentiment of event feedback
 */
export async function getFeedbackSentiment(eventId: string) {
  await validateEventOwnership(eventId);

  try {
    const feedbackList = await db
      .select()
      .from(eventFeedback)
      .where(eq(eventFeedback.eventId, eventId));

    const feedbackComments = feedbackList
      .map(f => f.comment)
      .filter(Boolean) as string[];

    if (feedbackComments.length === 0) {
      return { overallSentiment: 'neutral', keyThemes: [], averageRating: 0 } as SentimentResult;
    }

    const analysis = await aiSentimentAnalysisFlow({
      feedback: feedbackComments,
    });

    return analysis as SentimentResult;
  } catch (error) {
    console.error('Sentiment Analysis Error:', error);
    return { overallSentiment: 'neutral', keyThemes: [], averageRating: 0 } as SentimentResult;
  }
}
