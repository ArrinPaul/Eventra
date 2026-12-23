'use server';

import { and, asc, eq, gt, inArray, ne, notInArray, sql } from 'drizzle-orm';
import { connectionRecommendationFlow, contentRecommendationFlow, generateEmbedding, recommendationFlow } from '@/lib/ai';
import { requireAuth } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { aiRecommendationCache, communities, communityMembers, events, follows, tickets, users } from '@/lib/db/schema';
import { LIVE_STATUSES } from '@/lib/event-options';
import { wants } from '@/lib/preferences';
import { isEnabled } from '@/lib/settings';

type Viewer = Awaited<ReturnType<typeof requireAuth>>;

export type EventPick = { id: string; title: string; category: string; startDate: Date; imageUrl: string | null; reason: string };
export type CommunityPick = { id: string; name: string; category: string; reason: string };
export type AIConnectionRecommendation = { userId: string; name: string; image: string | null; role: string; conversationStarter: string };

const HOURS_KEPT = 6;

const splitInterests = (user: Viewer) => (user.interests ?? '').split(',').map((i) => i.trim()).filter(Boolean);
const sharedInterest = (interests: string[], text: string) => interests.find((i) => text.toLowerCase().includes(i.toLowerCase()));

/** AI answers cost money and time, so each person's are kept for a few hours. Failures are not kept. */
async function cached<T extends unknown[]>(userId: string, cacheKey: string, ask: () => Promise<T>): Promise<T> {
  const mine = and(eq(aiRecommendationCache.userId, userId), eq(aiRecommendationCache.cacheKey, cacheKey));
  const [hit] = await db
    .select({ payload: aiRecommendationCache.payload })
    .from(aiRecommendationCache)
    .where(and(mine, gt(aiRecommendationCache.updatedAt, sql`now() - interval '${sql.raw(String(HOURS_KEPT))} hours'`)));
  if (hit) return hit.payload as T;

  const payload = await ask().catch(() => [] as unknown as T);
  if (payload.length > 0) {
    await db
      .insert(aiRecommendationCache)
      .values({ userId, cacheKey, payload })
      .onConflictDoUpdate({ target: [aiRecommendationCache.userId, aiRecommendationCache.cacheKey], set: { payload, updatedAt: sql`now()` } });
  }
  return payload;
}

/** Turns someone's interests into numbers once, so the database can find similar events and people. */
async function getEmbedding(user: Viewer): Promise<number[] | null> {
  if (user.embedding) return user.embedding;
  if (!user.interests && !user.bio) return null;
  const vector = (await generateEmbedding(`Interests: ${user.interests ?? ''}. About: ${user.bio ?? ''}`).catch(() => null))?.[0]?.embedding;
  if (vector) await db.update(users).set({ embedding: vector }).where(eq(users.id, user.id));
  return vector ?? null;
}

const byDistance = (column: typeof events.embedding | typeof users.embedding, vector: number[]) =>
  sql`${column} <=> ${JSON.stringify(vector)}::vector nulls last`;

/** Upcoming public events this person has no ticket for. The AI picks and explains; without it, shared interests decide. */
async function pickEvents(user: Viewer, vector: number[] | null): Promise<EventPick[]> {
  const taken = db.select({ id: tickets.eventId }).from(tickets).where(and(eq(tickets.userId, user.id), ne(tickets.status, 'cancelled')));
  const candidates = await db
    .select({ id: events.id, title: events.title, description: events.description, category: events.category, startDate: events.startDate, imageUrl: events.imageUrl })
    .from(events)
    .where(and(inArray(events.status, LIVE_STATUSES), eq(events.visibility, 'public'), gt(events.startDate, new Date()), notInArray(events.id, taken)))
    .orderBy(vector ? byDistance(events.embedding, vector) : asc(events.startDate))
    .limit(15);
  if (candidates.length === 0) return [];

  const interests = splitInterests(user);
  const picks = await cached(user.id, 'events', async () =>
    (await recommendationFlow({
      userInterests: interests,
      userRole: user.role,
      availableEvents: candidates.map(({ id, title, description, category }) => ({ id, title, description, category })),
    })).recommendations ?? []
  );
  const reasons = new Map(picks.map((pick) => [pick.eventId, pick.reason]));
  const chosen = candidates.filter((c) => reasons.has(c.id));
  return (chosen.length > 0 ? chosen : candidates).slice(0, 6).map(({ description, ...event }) => {
    const shared = sharedInterest(interests, `${event.title} ${event.category} ${description}`);
    return { ...event, reason: reasons.get(event.id) ?? (shared ? `Matches your interest in ${shared}` : 'Coming up soon') };
  });
}

async function pickCommunities(user: Viewer): Promise<CommunityPick[]> {
  const joined = db.select({ id: communityMembers.communityId }).from(communityMembers).where(eq(communityMembers.userId, user.id));
  const candidates = await db
    .select({ id: communities.id, name: communities.name, category: communities.category, description: communities.description })
    .from(communities)
    .where(and(eq(communities.isPrivate, false), notInArray(communities.id, joined)))
    .orderBy(sql`${communities.memberCount} desc`)
    .limit(20);
  if (candidates.length === 0) return [];

  const interests = splitInterests(user);
  const picks = await cached(user.id, 'communities', async () =>
    (await contentRecommendationFlow({
      userInterests: interests,
      availableContent: candidates.map((c) => ({ contentId: c.id, title: c.name, category: c.category })),
    })).recommendedContent ?? []
  );
  const reasons = new Map(picks.map((pick) => [pick.contentId, pick.reason]));
  const chosen = candidates.filter((c) => reasons.has(c.id));
  return (chosen.length > 0 ? chosen : candidates).slice(0, 6).map(({ description, ...community }) => {
    const shared = sharedInterest(interests, `${community.name} ${community.category} ${description}`);
    return { ...community, reason: reasons.get(community.id) ?? (shared ? `Matches your interest in ${shared}` : 'Popular on Eventra') };
  });
}

async function pickPeople(user: Viewer, vector: number[] | null): Promise<AIConnectionRecommendation[]> {
  const known = db.select({ id: follows.followingId }).from(follows).where(eq(follows.followerId, user.id));
  const candidates = await db
    .select({ id: users.id, name: users.name, image: users.image, role: users.role, interests: users.interests })
    .from(users)
    .where(and(ne(users.id, user.id), eq(users.status, 'active'), wants('publicProfile'), notInArray(users.id, known)))
    .orderBy(vector ? byDistance(users.embedding, vector) : sql`${users.points} desc`)
    .limit(10);
  if (candidates.length === 0) return [];

  const interests = splitInterests(user);
  const picks = await cached(user.id, 'people', async () =>
    (await connectionRecommendationFlow({
      userProfile: { name: user.name, interests: user.interests, role: user.role },
      network: candidates.map(({ id, name, interests: theirs, role }) => ({ id, name, interests: theirs, role })),
    })).connections ?? []
  );
  const starters = new Map(picks.map((pick) => [pick.userId, pick.conversationStarter]));
  const chosen = candidates.filter((c) => starters.has(c.id));
  return (chosen.length > 0 ? chosen : candidates).slice(0, 6).map((person) => {
    const shared = sharedInterest(interests, person.interests ?? '');
    return {
      userId: person.id,
      name: person.name || 'Member',
      image: person.image,
      role: person.role,
      conversationStarter: starters.get(person.id) ?? (shared ? `You both like ${shared}.` : 'Say hello.'),
    };
  });
}

export async function getRecommendations() {
  const user = await requireAuth();
  if (!(await isEnabled('aiRecommendations'))) return { events: [], communities: [], people: [] };
  const vector = await getEmbedding(user);
  const [eventPicks, communityPicks, people] = await Promise.all([pickEvents(user, vector), pickCommunities(user), pickPeople(user, vector)]);
  return { events: eventPicks, communities: communityPicks, people };
}

export async function getAIConnectionRecommendations(): Promise<AIConnectionRecommendation[]> {
  const user = await requireAuth().catch(() => null);
  if (!user || !(await isEnabled('aiRecommendations'))) return [];
  return pickPeople(user, await getEmbedding(user));
}
