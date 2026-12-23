'use server';

import { db } from '@/lib/db';
import { networkingMeetings, users, events } from '@/lib/db/schema';
import { eq, and, or, desc, inArray, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireAuth } from '@/lib/auth-utils';
import { logger } from '@/lib/logger';

import { checkSlotConflict, generateAvailableSlots } from '@/core/utils/meetings';

export interface RequestMeetingInput {
  eventId: string;
  recipientId: string;
  title: string;
  message?: string;
  startTime: string; // ISO date
  durationMinutes?: number; // 15 or 30 mins default
  meetingType?: 'virtual' | 'in_person';
  locationDetails?: string;
}

/** Whether either person already has something at this time, at any event. */
async function isBusy(people: string[], start: Date, end: Date, ignoreMeetingId?: string) {
  const meetings = await db.query.networkingMeetings.findMany({
    where: and(
      or(inArray(networkingMeetings.requesterId, people), inArray(networkingMeetings.recipientId, people)),
      ignoreMeetingId ? ne(networkingMeetings.id, ignoreMeetingId) : undefined
    ),
  });
  return checkSlotConflict(start, end, meetings);
}

/**
 * Request a 1-on-1 meeting with an attendee / speaker
 */
export async function requestMeeting(input: RequestMeetingInput) {
  try {
    const user = await requireAuth();

    if (user.id === input.recipientId) {
      return { success: false, error: 'You cannot book a 1-on-1 meeting with yourself.' };
    }

    const duration = input.durationMinutes || 15;
    const startDate = new Date(input.startTime);
    const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

    if (startDate < new Date()) {
      return { success: false, error: 'Meeting time must be in the future.' };
    }

    if (await isBusy([user.id, input.recipientId], startDate, endDate)) {
      return { success: false, error: 'One of you already has a meeting at this time. Please choose another slot.' };
    }

    const roomId = `meet_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const [created] = await db.insert(networkingMeetings).values({
      eventId: input.eventId as any,
      requesterId: user.id,
      recipientId: input.recipientId,
      title: input.title.trim(),
      message: input.message?.trim() || null,
      startTime: startDate,
      endTime: endDate,
      durationMinutes: duration,
      status: 'pending',
      meetingType: input.meetingType || 'virtual',
      locationDetails: input.locationDetails || (input.meetingType === 'in_person' ? 'Networking Lounge' : 'Virtual Stage Room'),
      roomId,
    }).returning();

    revalidatePath('/networking');
    return { success: true, meeting: created };
  } catch (error: any) {
    logger.error('Failed to request meeting:', error);
    return { success: false, error: error.message || 'Failed to request meeting' };
  }
}

/**
 * Respond to an incoming meeting request ('accept' | 'decline')
 */
export async function respondToMeeting(meetingId: string, action: 'accept' | 'decline') {
  try {
    const user = await requireAuth();

    const meeting = await db.query.networkingMeetings.findFirst({
      where: eq(networkingMeetings.id, meetingId as any),
    });

    if (!meeting) {
      return { success: false, error: 'Meeting not found' };
    }

    if (meeting.recipientId !== user.id) {
      return { success: false, error: 'Unauthorized: Only the recipient can respond to this request.' };
    }

    if (meeting.status !== 'pending') {
      return { success: false, error: `This meeting was already ${meeting.status}.` };
    }

    const newStatus = action === 'accept' ? 'accepted' : 'declined';

    await db.update(networkingMeetings).set({
      status: newStatus,
      updatedAt: new Date(),
    }).where(eq(networkingMeetings.id, meetingId as any));

    revalidatePath('/networking');
    return { success: true, status: newStatus };
  } catch (error: any) {
    logger.error('Failed to respond to meeting:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Cancel a meeting (requester or recipient)
 */
export async function cancelMeeting(meetingId: string) {
  try {
    const user = await requireAuth();

    const meeting = await db.query.networkingMeetings.findFirst({
      where: eq(networkingMeetings.id, meetingId as any),
    });

    if (!meeting) {
      return { success: false, error: 'Meeting not found' };
    }

    if (meeting.requesterId !== user.id && meeting.recipientId !== user.id) {
      return { success: false, error: 'Unauthorized to cancel this meeting.' };
    }

    await db.update(networkingMeetings).set({
      status: 'cancelled',
      updatedAt: new Date(),
    }).where(eq(networkingMeetings.id, meetingId as any));

    revalidatePath('/networking');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

/**
 * Get all meetings (incoming & outgoing) for current user
 */
export async function getUserMeetings(eventId?: string) {
  try {
    const user = await requireAuth();

    const queryWhere = eventId
      ? and(
          or(
            eq(networkingMeetings.requesterId, user.id),
            eq(networkingMeetings.recipientId, user.id)
          ),
          eq(networkingMeetings.eventId, eventId as any)
        )
      : or(
          eq(networkingMeetings.requesterId, user.id),
          eq(networkingMeetings.recipientId, user.id)
        );

    const list = await db.query.networkingMeetings.findMany({
      where: queryWhere,
      with: {
        requester: { columns: { id: true, name: true, image: true } },
        recipient: { columns: { id: true, name: true, image: true } },
        event: { columns: { id: true, title: true } },
      },
      orderBy: [desc(networkingMeetings.startTime)],
    });

    const incoming = list.filter((m) => m.recipientId === user.id);
    const outgoing = list.filter((m) => m.requesterId === user.id);
    const confirmed = list.filter((m) => m.status === 'accepted');

    return {
      success: true,
      meetings: list,
      incoming,
      outgoing,
      confirmed,
    };
  } catch (error: any) {
    logger.error('Failed to get user meetings:', error);
    return {
      success: false,
      meetings: [],
      incoming: [],
      outgoing: [],
      confirmed: [],
      error: error.message,
    };
  }
}
