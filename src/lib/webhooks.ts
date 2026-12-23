import 'server-only';
import { createHmac } from 'crypto';
import { and, eq, isNull, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { activityFeed, events } from '@/lib/db/schema';
import { runLater } from '@/lib/background';
import { fetchPublicPage } from '@/lib/public-url';

export const WEBHOOK_EVENTS = ['registration.created', 'checkin.completed', 'event.cancelled'] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/**
 * Tells the organizer's own systems that something happened. The receiver checks
 * the X-Eventra-Signature header: an HMAC-SHA256 of the body, made with the webhook's secret.
 * shortcut: each message is tried once. Add a retry queue when organizers depend on every message.
 */
export async function deliverWebhooks(eventId: string, type: WebhookEvent, data: Record<string, unknown>) {
  const hooks = await db
    .select({ url: activityFeed.content, metadata: activityFeed.metadata })
    .from(activityFeed)
    .innerJoin(events, eq(events.id, eventId))
    .where(
      and(
        eq(activityFeed.type, 'organizer_webhook'),
        // One made for this event, or for all events of its organizer.
        or(eq(activityFeed.targetId, eventId), and(isNull(activityFeed.targetId), eq(activityFeed.userId, events.organizerId)))
      )
    );

  const body = JSON.stringify({ type, eventId, createdAt: new Date().toISOString(), data });
  await Promise.allSettled(
    hooks.map(async ({ url, metadata }) => {
      const { events: wanted = [], secret = '' } = (metadata ?? {}) as { events?: string[]; secret?: string };
      if (!url || !wanted.includes(type)) return;
      const signature = createHmac('sha256', secret).update(body).digest('hex');
      const response = await fetchPublicPage(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Eventra-Event': type, 'X-Eventra-Signature': `sha256=${signature}` },
        body,
      });
      if (!response.ok) console.warn(`Webhook for event ${eventId} answered ${response.status}`);
    })
  );
}

export const sendWebhooks = (...args: Parameters<typeof deliverWebhooks>) => runLater(() => deliverWebhooks(...args));
