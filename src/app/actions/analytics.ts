'use server';

import { requirePermission } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { events, tickets, users, chatMessages, userBadges, eventFeedback } from '@/lib/db/schema';
import { and, desc, eq, gte, lt, ne, sql, or, arrayContains } from 'drizzle-orm';
import { ai } from '@/lib/ai';
import { reason } from '@/lib/reason';

export interface PlatformAnalytics {
  stats: {
    totalUsers: number;
    activeEvents: number;
    totalRegistrations: number;
    userTrend: number;
    upcomingEvents: number;
    completedEvents: number;
    averageRating: number;
  };
  detailed: {
    engagement: {
      registrations: number;
      messages: number;
      badgesEarned: number;
    };
    growthData: Array<{ name: string; value: number }>;
    usersByRole: Record<string, number>;
    eventsByStatus: Record<string, number>;
    eventsByCategory: Record<string, number>;
    engagementTrends: Array<{ date: string; registrations: number; messages: number; reviews: number }>;
    demographics: {
      byRole: Record<string, number>;
      byCountry: Record<string, number>;
    };
  };
}

export async function getPlatformAnalytics(): Promise<PlatformAnalytics> {
  await requirePermission('manage_platform');

  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    // 1. Basic Stats
    const totalUsers = await db.select({ count: sql<number>`count(*)` }).from(users);
    const activeEvents = await db.select({ count: sql<number>`count(*)` }).from(events).where(eq(events.status, 'published'));
    const totalRegistrations = await db.select({ count: sql<number>`count(*)` }).from(tickets);
    
    const upcomingEvents = await db.select({ count: sql<number>`count(*)` }).from(events).where(gte(events.startDate, now));
    const completedEvents = await db.select({ count: sql<number>`count(*)` }).from(events).where(lt(events.endDate, now));
    
    const ratingData = await db.select({ avg: sql<number>`avg(${eventFeedback.rating})` }).from(eventFeedback);
    const averageRating = Number(Number(ratingData[0]?.avg || 0).toFixed(1));

    const currentUsersCount = await db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.createdAt, thirtyDaysAgo));
    const previousUsersCount = await db.select({ count: sql<number>`count(*)` }).from(users).where(and(gte(users.createdAt, sixtyDaysAgo), lt(users.createdAt, thirtyDaysAgo)));

    const cCount = Number(currentUsersCount[0]?.count || 0);
    const pCount = Number(previousUsersCount[0]?.count || 0);
    const userTrend = pCount > 0 ? ((cCount - pCount) / pCount) * 100 : cCount > 0 ? 100 : 0;

    // 2. Distributions
    const roleRows = await db.select({ role: users.role, count: sql<number>`count(*)` }).from(users).groupBy(users.role);
    const countryRows = await db
      .select({ country: sql<string>`initcap(trim(${users.country}))`, count: sql<number>`count(*)` })
      .from(users)
      .where(sql`trim(${users.country}) <> ''`)
      .groupBy(sql`initcap(trim(${users.country}))`)
      .orderBy(sql`count(*) desc`)
      .limit(10);
    const statusRows = await db.select({ status: events.status, count: sql<number>`count(*)` }).from(events).groupBy(events.status);
    const categoryRows = await db.select({ category: events.category, count: sql<number>`count(*)` }).from(events).groupBy(events.category);

    // 3. Growth Data (Last 30 days)
    const growthRows = await db.select({
      day: sql<string>`date(${users.createdAt})::text`,
      count: sql<number>`count(*)`,
      sort: sql<string>`min(${users.createdAt}::text)`
    }).from(users)
      .where(gte(users.createdAt, thirtyDaysAgo))
      .groupBy(sql`date(${users.createdAt})`)
      .orderBy(sql`min(${users.createdAt})`);

    // 4. Engagement
    const messageCount = await db.select({ count: sql<number>`count(*)` }).from(chatMessages);
    const badgeCount = await db.select({ count: sql<number>`count(*)` }).from(userBadges);

    return {
      stats: {
        totalUsers: Number(totalUsers[0]?.count || 0),
        activeEvents: Number(activeEvents[0]?.count || 0),
        totalRegistrations: Number(totalRegistrations[0]?.count || 0),
        userTrend,
        upcomingEvents: Number(upcomingEvents[0]?.count || 0),
        completedEvents: Number(completedEvents[0]?.count || 0),
        averageRating,
      },
      detailed: {
        engagement: {
          registrations: Number(totalRegistrations[0]?.count || 0),
          messages: Number(messageCount[0]?.count || 0),
          badgesEarned: Number(badgeCount[0]?.count || 0),
        },
        growthData: growthRows.map(r => ({ name: r.day, value: Number(r.count) })),
        usersByRole: Object.fromEntries(roleRows.map(r => [r.role, Number(r.count)])),
        eventsByStatus: Object.fromEntries(statusRows.map(r => [r.status, Number(r.count)])),
        eventsByCategory: Object.fromEntries(categoryRows.map(r => [r.category, Number(r.count)])),
        engagementTrends: [], 
        demographics: {
          byRole: Object.fromEntries(roleRows.map(r => [r.role, Number(r.count)])),
          byCountry: Object.fromEntries(countryRows.map(r => [r.country, Number(r.count)])),
        }
      }
    };
  } catch (error) {
    console.error('getPlatformAnalytics Error:', error);
    throw reason('Failed to fetch platform analytics');
  }
}

export async function getAIAnalyticsInsights(data: any) { 
  await requirePermission('run_events');
  
  try {
    const prompt = `
      Analyze these organizer metrics and provide 2-3 sentences of strategic advice.
      Metrics: ${JSON.stringify(data)}
      
      Focus on growth and attendee engagement.
    `;
    
    const result = await ai.generate(prompt);
    return result.text;
  } catch (error) {
    console.error('AI Insights Error:', error);
    return 'Unable to generate AI insights at this time.';
  }
}

export interface OrganizerRegistrationDashboard {
  totalRegistrations: number;
  registrationTrend: number;
  checkInRate: number;
  byEvent: Array<{ title: string; registrations: number; checkedIn: number }>;
  daily: Array<{ date: string; count: number }>;
}

export async function getOrganizerRegistrationDashboard(): Promise<OrganizerRegistrationDashboard> {
  const user = await requirePermission('run_events');

  const now = Date.now();
  const currentStart = new Date(now - 30 * 24 * 60 * 60 * 1000);
  const previousStart = new Date(now - 60 * 24 * 60 * 60 * 1000);
  const active = ne(tickets.status, 'cancelled');
  const mine = or(eq(events.organizerId, user.id), arrayContains(events.coOrganizerIds, [user.id]));

  const [[trend], byEvent, daily] = await Promise.all([
    db
      .select({
        current: sql<number>`count(*) filter (where ${gte(tickets.purchaseDate, currentStart)})::int`,
        previous: sql<number>`count(*) filter (where ${lt(tickets.purchaseDate, currentStart)})::int`,
      })
      .from(tickets)
      .innerJoin(events, eq(tickets.eventId, events.id))
      .where(and(mine, active, gte(tickets.purchaseDate, previousStart))),
    db
      .select({
        title: events.title,
        registrations: sql<number>`count(${tickets.id})::int`,
        checkedIn: sql<number>`count(*) filter (where ${eq(tickets.status, 'checked-in')})::int`,
      })
      .from(events)
      .leftJoin(tickets, and(eq(tickets.eventId, events.id), active))
      .where(mine)
      .groupBy(events.id, events.title)
      .orderBy(desc(sql`count(${tickets.id})`)),
    db
      .select({
        date: sql<string>`date(${tickets.purchaseDate})::text`,
        count: sql<number>`count(*)::int`,
      })
      .from(tickets)
      .innerJoin(events, eq(tickets.eventId, events.id))
      .where(and(mine, active, gte(tickets.purchaseDate, currentStart)))
      .groupBy(sql`date(${tickets.purchaseDate})`)
      .orderBy(sql`date(${tickets.purchaseDate})`),
  ]);

  const totalRegistrations = byEvent.reduce((sum, e) => sum + e.registrations, 0);
  const checkedIn = byEvent.reduce((sum, e) => sum + e.checkedIn, 0);
  const { current, previous } = trend;

  return {
    totalRegistrations,
    registrationTrend: previous > 0 ? Math.round(((current - previous) / previous) * 100) : current > 0 ? 100 : 0,
    checkInRate: totalRegistrations > 0 ? Math.round((checkedIn / totalRegistrations) * 100) : 0,
    byEvent,
    daily,
  };
}
