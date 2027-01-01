'use server';

import { can } from '@/lib/permissions';
import { aiTaskGenerationFlow, isAiConfigured } from '@/lib/ai';
import { db } from '@/lib/db';
import { events } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { validateEventOwnership, requirePermission } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function generateEventTasks(eventId: string) {
  const user = await requirePermission('run_events');
  // Without a key the flow answers with a fixed list, which would look like advice for this event.
  if (!isAiConfigured()) return { success: false, error: 'AI is not set up on this site. Add your tasks yourself.' };
  try {
    await enforceRateLimit({ userId: user.id, scope: 'ai:event-tasks', limit: 5 });
  } catch {
    return { success: false, error: 'Too many requests. Please wait a moment and try again.' };
  }

  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId),
    });

    if (!event) {
      return { success: false, error: 'Event not found' };
    }

    if (event.organizerId !== user.id && !can(user.role, 'manage_platform')) {
      return { success: false, error: 'Unauthorized' };
    }

    const result = await aiTaskGenerationFlow({
      eventTitle: event.title,
      eventDescription: event.description,
      eventType: event.type || 'physical',
      category: event.category,
      startDate: event.startDate.toISOString(),
      endDate: event.endDate.toISOString(),
      capacity: event.capacity,
      isOnline: event.type === 'online',
    });

    return { success: true, tasks: result.tasks };
  } catch (error) {
    logger.error('AI task generation failed', error);
    return { success: false, error: 'Task generation failed' };
  }
}
