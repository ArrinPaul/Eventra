import { db } from '@/lib/db';
import { orders, tickets, events } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { logger } from '@/lib/logger';

/**
 * Refund without an authorization check.
 *
 * This is intentionally NOT a `'use server'` action — every export of a
 * `'use server'` file is a client-callable RPC endpoint, which this must
 * never be. Only trusted server-side callers that have already established
 * the request is legitimate (the signature-verified payment webhook, or
 * `refundOrder` after its own authorization check) may call this directly.
 */
export async function refundOrderInternal(orderId: string) {
  try {
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
    });

    if (!order) return { success: false, error: 'Order not found' };
    if (order.status === 'refunded') return { success: false, error: 'Already refunded' };

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({ status: 'refunded', updatedAt: new Date() })
        .where(eq(orders.id, orderId));

      await tx
        .update(tickets)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(and(
          eq(tickets.eventId, order.eventId),
          eq(tickets.userId, order.userId)
        ));

      await tx
        .update(events)
        .set({ registeredCount: sql`GREATEST(${events.registeredCount} - ${order.totalTickets}, 0)` })
        .where(eq(events.id, order.eventId));
    });

    revalidatePath('/tickets');
    return { success: true };
  } catch (error) {
    logger.error('Refund failed', error);
    return { success: false, error: 'Refund failed' };
  }
}
