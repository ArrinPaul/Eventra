'use server';

import { db } from '@/lib/db';
import { chatRooms, chatMessages, users, chatParticipants } from '@/lib/db/schema';
import { auth } from '@/lib/auth';
import { eq, and, desc, ne, sql, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { FEATURE_OFF, isEnabled } from '@/lib/settings';
import { alias } from 'drizzle-orm/pg-core';
import { aiChatbotFlow } from '@/lib/ai';
import { reason } from '@/lib/reason';

const sendMessageSchema = z.object({
  roomId: z.string().uuid(),
  content: z.string().min(1).max(2000),
  imageUrl: z.string().url().optional().or(z.literal('')),
});

const createRoomSchema = z.object({
  name: z.string().max(100).optional(),
  type: z.enum(['direct', 'group', 'event']),
  eventId: z.string().uuid().optional(),
  participantIds: z.array(z.string()).optional(), // For group or direct
});

/**
 * Get all chat rooms the current user is a participant in
 */
export async function getChatRooms() {
  const { userId } = await auth();
  if (!userId) return [];

  try {
    const userRooms = await db
      .select({
        id: chatRooms.id,
        name: chatRooms.name,
        type: chatRooms.type,
        eventId: chatRooms.eventId,
        createdAt: chatRooms.createdAt,
      })
      .from(chatRooms)
      .innerJoin(chatParticipants, eq(chatRooms.id, chatParticipants.roomId))
      .where(eq(chatParticipants.userId, userId))
      .orderBy(desc(chatRooms.createdAt));
    
    // A direct chat is named after the other person, whoever started it.
    const directIds = userRooms.filter((room) => room.type === 'direct').map((room) => room.id);
    if (directIds.length === 0) return userRooms;
    const others = await db
      .select({ roomId: chatParticipants.roomId, name: users.name })
      .from(chatParticipants)
      .innerJoin(users, eq(users.id, chatParticipants.userId))
      .where(and(inArray(chatParticipants.roomId, directIds), ne(chatParticipants.userId, userId)));
    const names = new Map(others.map((other) => [other.roomId, other.name]));
    return userRooms.map((room) => ({ ...room, name: names.get(room.id) ?? room.name }));
  } catch (error) {
    console.error('getChatRooms Error:', error);
    return [];
  }
}

/** Leaves a group. A chat between two people has no exit, because the other one would write into nothing. */
export async function leaveGroup(roomId: string): Promise<{ success: boolean }> {
  const { userId } = await auth();
  if (!userId) return { success: false };
  const [room] = await db.select({ type: chatRooms.type }).from(chatRooms).where(eq(chatRooms.id, roomId));
  if (!room || room.type === 'direct') return { success: false };
  await db.delete(chatParticipants).where(and(eq(chatParticipants.roomId, roomId), eq(chatParticipants.userId, userId)));
  return { success: true };
}

/**
 * Get messages for a specific room with security check
 */
export async function getChatMessages(roomId: string, limit: number = 50) {
  const { userId } = await auth();
  if (!userId) return [];

  try {
    // Security: Check if user is a participant
    const isParticipant = await db
      .select()
      .from(chatParticipants)
      .where(and(eq(chatParticipants.roomId, roomId), eq(chatParticipants.userId, userId)))
      .limit(1);

    if (isParticipant.length === 0) throw reason('Not a participant');

    const messages = await db
      .select({
        message: chatMessages,
        sender: {
          id: users.id,
          name: users.name,
          image: users.image,
        }
      })
      .from(chatMessages)
      .innerJoin(users, eq(chatMessages.senderId, users.id))
      .where(eq(chatMessages.roomId, roomId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(limit);
    
    return messages.reverse();
  } catch (error) {
    console.error('getChatMessages Error:', error);
    return [];
  }
}

/**
 * Send a message with validation and security check
 */
export async function sendMessage(rawInput: any) {
  const { userId } = await auth();
  if (!userId) throw reason('Authentication required');

  if (!(await isEnabled('chatEnabled'))) return { success: false, error: FEATURE_OFF };
  const validated = sendMessageSchema.safeParse(rawInput);
  if (!validated.success) return { success: false, error: 'Invalid message' };

  const { roomId, content, imageUrl } = validated.data;

  try {
    // Security check
    const isParticipant = await db
      .select()
      .from(chatParticipants)
      .where(and(eq(chatParticipants.roomId, roomId), eq(chatParticipants.userId, userId)))
      .limit(1);

    if (isParticipant.length === 0) throw reason('Not a participant');

    const newMessage = await db.insert(chatMessages).values({
      roomId,
      senderId: userId,
      content,
      imageUrl,
    }).returning();

    return { success: true, message: newMessage[0] };
  } catch (error) {
    console.error('sendMessage Error:', error);
    return { success: false, error: 'Failed to send' };
  }
}

/**
 * Generate AI-suggested replies based on recent conversation context
 */
export async function getAISuggestedReplies(roomId: string) {
  const { userId } = await auth();
  if (!userId) return [];

  try {
    const recentMessages = await getChatMessages(roomId, 5);
    if (recentMessages.length === 0) return [];

    const context = recentMessages
      .map(m => `${m.sender.name}: ${m.message.content}`)
      .join('\n');

    const prompt = `
      Given the following recent chat messages in an event group, suggest 3 short, professional, and helpful replies that a user could send.
      
      CONVERSATION:
      ${context}
      
      Return the suggestions as a JSON array of strings.
    `;

    const { answer } = await aiChatbotFlow({
      question: prompt,
      eventContext: "General Networking Chat",
    });

    try {
      // Very basic extraction if the AI didn't follow JSON format perfectly
      const match = answer.match(/\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
      return [answer.split('\n')[0]]; // Fallback
    } catch (e) {
      return [];
    }
  } catch (error) {
    console.error('getAISuggestedReplies Error:', error);
    return [];
  }
}

/**
 * Create a new chat room and add participants
 */
export async function createChatRoom(rawInput: any) {
  const { userId } = await auth();
  if (!userId) throw reason('Authentication required');

  const validated = createRoomSchema.safeParse(rawInput);
  if (!validated.success) throw reason('Invalid room data');

  if (!(await isEnabled('chatEnabled'))) throw reason(FEATURE_OFF);
  const { name, type, eventId, participantIds } = validated.data;

  if (type === 'direct') {
    const otherId = participantIds?.find((id) => id !== userId);
    if (!otherId) throw reason('Invalid room data');
    const other = alias(chatParticipants, 'other');
    const [existing] = await db
      .select({ room: chatRooms })
      .from(chatRooms)
      .innerJoin(chatParticipants, and(eq(chatParticipants.roomId, chatRooms.id), eq(chatParticipants.userId, userId)))
      .innerJoin(other, and(eq(other.roomId, chatRooms.id), eq(other.userId, otherId)))
      .where(eq(chatRooms.type, 'direct'))
      .limit(1);
    if (existing) return existing.room;
  }

  try {
    const result = await db.transaction(async (tx) => {
      // 1. Create Room
      const newRoom = await tx.insert(chatRooms).values({
        name,
        type,
        eventId,
      }).returning();

      const roomId = newRoom[0].id;

      // 2. Add Creator
      await tx.insert(chatParticipants).values({
        roomId,
        userId: userId,
      });

      // 3. Add other participants if provided
      if (participantIds && participantIds.length > 0) {
        const participants = participantIds
          .filter(id => id !== userId)
          .map(id => ({ roomId, userId: id }));
        
        if (participants.length > 0) {
          await tx.insert(chatParticipants).values(participants);
        }
      }

      return newRoom[0];
    });

    revalidatePath('/chat');
    return result;
  } catch (error) {
    console.error('createChatRoom Error:', error);
    throw reason('Failed to create room');
  }
}
