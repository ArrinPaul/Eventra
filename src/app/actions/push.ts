'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth-utils';
import { db } from '@/lib/db';
import { pushSubscriptions } from '@/lib/db/schema';

// The server sends requests to this address, so only the browsers' own push services are allowed.
const PUSH_HOSTS = /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000).refine((value) => {
    const { protocol, hostname, port } = new URL(value);
    return protocol === 'https:' && port === '' && PUSH_HOSTS.test(hostname);
  }, 'Unknown push service'),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

export async function savePushSubscription(input: unknown) {
  const user = await requireAuth();
  const { endpoint, keys } = subscriptionSchema.parse(input);
  // A shared browser belongs to whoever signed in last.
  await db
    .insert(pushSubscriptions)
    .values({ endpoint, userId: user.id, ...keys })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, ...keys } });
}

export async function removePushSubscription(endpoint: string) {
  const user = await requireAuth();
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, user.id)));
}
