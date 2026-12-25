import { aiChatbotFlow } from '@/lib/ai';
import { db } from '@/lib/db';
import { aiChatSessions, aiChatMessages } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { requireEventView } from '@/lib/auth-utils';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function POST(req: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized: Authentication required' }, { status: 401 });
  }

  const { question, eventContext, eventId } = await req.json();

  if (typeof question !== 'string' || !question.trim() || typeof eventContext !== 'string' || !eventId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  try {
    // Enforce rate limit (15 requests per minute)
    await enforceRateLimit({
      userId,
      scope: 'api-ai-chat',
      limit: 15,
      windowMs: 60_000,
    });

    await requireEventView(eventId);

    // 1. Manage AI Chat Session Persistence
    let chatSessionId: string;
    
    if (userId) {
      // Find or create session for this user and event
      const existingSession = await db.query.aiChatSessions.findFirst({
        where: (sessions, { and, eq }) => 
          and(eq(sessions.userId, userId), eq(sessions.eventId, eventId))
      });

      if (existingSession) {
        chatSessionId = existingSession.id;
      } else {
        const newSession = await db.insert(aiChatSessions).values({
          userId,
          eventId,
          title: `Chat about event ${eventId}`,
        }).returning();
        chatSessionId = newSession[0].id;
      }
    }

    // 2. Fetch History (if we have a session)
    let history: any[] = [];
    if (userId) {
      const messages = await db
        .select()
        .from(aiChatMessages)
        .where(eq(aiChatMessages.sessionId, chatSessionId!))
        .orderBy(desc(aiChatMessages.createdAt))
        .limit(10);

      history = messages.reverse().map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        content: [{ text: m.content }],
      }));
    }

    // 3. Run AI Flow
    const { answer } = await aiChatbotFlow({
      question: question.slice(0, 500),
      eventContext: eventContext.slice(0, 20_000),
      messages: history,
    });


    // 4. Save messages to DB if authenticated
    if (userId) {
      await db.insert(aiChatMessages).values([
        { sessionId: chatSessionId!, role: 'user', content: question },
        { sessionId: chatSessionId!, role: 'assistant', content: answer },
      ]);
    }

    return NextResponse.json({ answer });
  } catch (error: any) {
    if (error?.message?.startsWith('Rate limit')) return NextResponse.json({ error: error.message }, { status: 429 });
    if (error?.message === 'Event not found') return NextResponse.json({ error: error.message }, { status: 404 });
    console.error('AI Chat Error:', error);
    return NextResponse.json({ error: 'Failed to process AI request' }, { status: 500 });
  }
}
