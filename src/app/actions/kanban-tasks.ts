'use server';

import { db } from '@/lib/db';
import { events, kanbanTasks } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { validateEventOwnership } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';
import { z } from 'zod';
import { reason } from '@/lib/reason';

const taskSchema = z.object({
  id: z.string(),
  taskId: z.string().optional(),
  content: z.string().min(1).max(1000),
  column: z.string(),
  priority: z.string(),
  estimatedDuration: z.string().default('TBD'),
  completed: z.boolean().default(false),
  subtasks: z.array(z.any()).default([]),
});

export async function getEventTasks(eventId: string) {
  await validateEventOwnership(eventId);

  try {
    const result = await db
      .select()
      .from(kanbanTasks)
      .where(eq(kanbanTasks.eventId, eventId));

    return result;
  } catch (error) {
    logger.error('Failed to fetch tasks', error);
    // Not an empty list: the board would show nothing, and the next save would delete everything.
    throw reason('Could not load the tasks');
  }
}

export async function saveEventTasks(eventId: string, tasks: any[]) {
  // Ownership, not just the organizer role: this replaces the whole board.
  const user = await validateEventOwnership(eventId);
  if (!user) return { success: false, error: 'Unauthorized' };

  const parsed = z.array(taskSchema).max(500).safeParse(tasks);
  if (!parsed.success) return { success: false, error: 'Failed to save tasks' };

  try {
    await db.transaction(async (tx) => {
      // Two quick saves must run one after the other, or both sets of rows stay.
      await tx.select({ id: events.id }).from(events).where(eq(events.id, eventId)).for('update');
      await tx.delete(kanbanTasks).where(eq(kanbanTasks.eventId, eventId));
      if (parsed.data.length === 0) return;
      await tx.insert(kanbanTasks).values(
        parsed.data.map(({ id, taskId, ...task }) => ({ ...task, taskId: taskId ?? id, eventId, organizerId: user.id }))
      );
    });

    revalidatePath(`/events/${eventId}/plan`);
    return { success: true };
  } catch (error) {
    logger.error('Failed to save tasks', error);
    return { success: false, error: 'Failed to save tasks' };
  }
}

// `taskId` is only unique within one event's board.
export async function updateTaskColumn(eventId: string, taskId: string, column: string) {
  await validateEventOwnership(eventId);

  try {
    await db
      .update(kanbanTasks)
      .set({ column, updatedAt: new Date() })
      .where(and(eq(kanbanTasks.eventId, eventId), eq(kanbanTasks.taskId, taskId)));

    return { success: true };
  } catch (error) {
    logger.error('Failed to update task', error);
    return { success: false, error: 'Failed to update task' };
  }
}
