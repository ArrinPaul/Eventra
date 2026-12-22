'use server';

import { db } from '@/lib/db';
import { events, tickets, ticketTiers, orders, promoCodes } from '@/lib/db/schema';
import { eq, and, lt, or, sql, isNull } from 'drizzle-orm';
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { logger } from '@/lib/logger';
import { generateEntryCode } from '@/core/utils/crypto';
import { validateAndApplyPromoCode } from './promo-codes';

export async function createCheckoutSession(eventId: string, tierId?: string, promoCode?: string) {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId),
    });

    if (!event) {
      return { success: false, error: 'Event not found' };
    }

    if (!event.isPaid || Number(event.price) === 0) {
      return { success: false, error: 'This is a free event' };
    }

    const existing = await db
      .select()
      .from(tickets)
      .where(and(eq(tickets.eventId, eventId), eq(tickets.userId, userId)))
      .limit(1);

    if (existing.length > 0) {
      return { success: false, error: 'Already registered for this event' };
    }

    // Resolve the tier (if any) up front so the checkout is priced correctly —
    // tiered events must charge the tier's price, not the base event price.
    let tier: typeof ticketTiers.$inferSelect | null = null;
    if (tierId) {
      tier = await db.query.ticketTiers.findFirst({
        where: and(eq(ticketTiers.id, tierId), eq(ticketTiers.eventId, eventId)),
      }) ?? null;
      if (!tier) {
        return { success: false, error: 'Ticket tier not found' };
      }
      if (tier.capacity !== -1 && tier.registeredCount >= tier.capacity) {
        return { success: false, error: 'This ticket tier is sold out' };
      }
    } else if (event.capacity !== -1 && event.registeredCount >= event.capacity) {
      return { success: false, error: 'Event is sold out' };
    }

    const baseAmount = tier ? Number(tier.price) : Number(event.price);

    // Re-validate the promo code server-side against the real price — never
    // trust a client-echoed discount. This is also what actually applies the
    // discount to the amount charged, which previously never happened.
    let promoCodeId: string | undefined;
    let chargeAmount = baseAmount;
    if (promoCode) {
      const promoResult = await validateAndApplyPromoCode(promoCode, eventId, baseAmount);
      if (!promoResult.success) {
        return { success: false, error: promoResult.error || 'Invalid promo code' };
      }
      promoCodeId = promoResult.promoCodeId;
      chargeAmount = Math.max(0, promoResult.finalAmount ?? baseAmount);
    }

    if (chargeAmount <= 0) {
      // A 100%-off promo code needs no payment — issue the ticket directly.
      return await issuePromoFreeTicket({ eventId, userId, tier, promoCodeId });
    }

    const apiKey = process.env.DODO_PAYMENTS_API_KEY;
    if (!apiKey) {
      return { success: false, error: 'Payment system not configured' };
    }

    // The cached product id on the event is only valid for the flat, full,
    // untiered price — a tiered or promo-discounted purchase always needs
    // its own product so it is priced correctly.
    let productId = (tier || promoCodeId) ? undefined : event.externalId;

    if (!productId) {
      const response = await fetch('https://api.dodopayments.com/v1/products', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: tier ? `${event.title} — ${tier.name}` : event.title,
          description: `Tickets for ${event.title}`,
          price: {
            price: Math.round(chargeAmount * 100),
            currency: 'INR',
          },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create product');
      }

      const product = await response.json();
      productId = product.product_id;

      if (!tier && !promoCodeId) {
        await db
          .update(events)
          .set({ externalId: productId })
          .where(eq(events.id, eventId));
      }
    }

    const checkoutResponse = await fetch('https://api.dodopayments.com/v1/checkout', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_cart: [
          {
            product_id: productId!,
            quantity: 1,
          },
        ],
        metadata: {
          userId,
          eventId,
          tierId: tierId || '',
          promoCodeId: promoCodeId || '',
          finalAmount: String(chargeAmount),
        },
        return_url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002'}/events/${eventId}?payment=success`,
      }),
    });

    if (!checkoutResponse.ok) {
      throw new Error('Failed to create checkout session');
    }

    const checkout = await checkoutResponse.json();

    return {
      success: true,
      checkoutUrl: checkout.checkout_url,
    };
  } catch (error) {
    logger.error('Payment checkout failed', error);
    return { success: false, error: 'Payment processing failed' };
  }
}

/**
 * A promo code that discounts a paid event down to $0 needs no payment
 * provider at all — issue the ticket directly, same as a free registration,
 * and record the promo usage atomically with it.
 */
async function issuePromoFreeTicket(opts: {
  eventId: string;
  userId: string;
  tier: typeof ticketTiers.$inferSelect | null;
  promoCodeId?: string;
}) {
  const { eventId, userId, tier, promoCodeId } = opts;

  const event = await db.query.events.findFirst({ where: eq(events.id, eventId) });
  if (!event) return { success: false, error: 'Event not found' };

  const ticketNumber = `TKT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
  const entryCode = generateEntryCode();
  const expiresAt = new Date(event.endDate);
  expiresAt.setHours(expiresAt.getHours() + 24);

  await db.transaction(async (tx) => {
    await tx.insert(tickets).values({
      eventId,
      userId,
      tierId: tier?.id,
      ticketNumber,
      entryCode,
      status: 'confirmed',
      price: '0',
      expiresAt,
    });

    const [updatedEvent] = await tx
      .update(events)
      .set({ registeredCount: sql`${events.registeredCount} + 1` })
      .where(and(
        eq(events.id, eventId),
        or(eq(events.capacity, -1), lt(events.registeredCount, events.capacity))
      ))
      .returning();

    if (!updatedEvent) {
      throw new Error('Event is sold out');
    }

    if (tier) {
      const [updatedTier] = await tx
        .update(ticketTiers)
        .set({ registeredCount: sql`${ticketTiers.registeredCount} + 1` })
        .where(and(
          eq(ticketTiers.id, tier.id),
          or(eq(ticketTiers.capacity, -1), lt(ticketTiers.registeredCount, ticketTiers.capacity))
        ))
        .returning();

      if (!updatedTier) {
        throw new Error('Ticket tier is sold out');
      }
    }

    if (promoCodeId) {
      await incrementPromoUsage(tx, promoCodeId);
    }
  });

  revalidatePath(`/events/${eventId}`);
  revalidatePath('/tickets');

  return { success: true, ticketNumber, entryCode };
}

/**
 * Best-effort, capacity-guarded usage increment. Never gates ticket issuance
 * on this succeeding — once a payment is captured (or a 100%-off code is
 * applied), the ticket must be delivered regardless of a usage-count race.
 */
async function incrementPromoUsage(tx: any, promoCodeId: string) {
  const [updated] = await tx
    .update(promoCodes)
    .set({ usedCount: sql`${promoCodes.usedCount} + 1`, updatedAt: new Date() })
    .where(and(
      eq(promoCodes.id, promoCodeId),
      or(isNull(promoCodes.maxUses), lt(promoCodes.usedCount, promoCodes.maxUses))
    ))
    .returning();

  if (!updated) {
    logger.warn('Promo code usage increment did not apply (likely hit maxUses concurrently)', { promoCodeId });
  }
}

export async function processFreeRegistration(eventId: string, tierId?: string) {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: 'Authentication required' };
  }

  try {
    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId),
    });

    if (!event) {
      return { success: false, error: 'Event not found' };
    }

    const existing = await db
      .select()
      .from(tickets)
      .where(and(eq(tickets.eventId, eventId), eq(tickets.userId, userId)))
      .limit(1);

    if (existing.length > 0) {
      return { success: false, error: 'Already registered' };
    }

    if (event.capacity !== -1 && event.registeredCount >= event.capacity) {
      if (event.waitlistEnabled) {
        return { success: false, error: 'Event is full - please join the waitlist' };
      }
      return { success: false, error: 'Event is sold out' };
    }

    const ticketNumber = `TKT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    const entryCode = generateEntryCode();
    const expiresAt = new Date(event.endDate);
    expiresAt.setHours(expiresAt.getHours() + 24);

    await db.transaction(async (tx) => {
      await tx.insert(tickets).values({
        eventId,
        userId,
        ticketNumber,
        entryCode,
        status: 'confirmed',
        price: '0',
        expiresAt,
      });

      // Re-check capacity in the incrementing statement so concurrent
      // registrations cannot both pass the pre-check and oversell the event.
      const [updatedEvent] = await tx
        .update(events)
        .set({ registeredCount: sql`${events.registeredCount} + 1` })
        .where(and(
          eq(events.id, eventId),
          or(eq(events.capacity, -1), lt(events.registeredCount, events.capacity))
        ))
        .returning();

      if (!updatedEvent) {
        throw new Error('Event is sold out');
      }
    });

    revalidatePath(`/events/${eventId}`);
    revalidatePath('/tickets');

    return { success: true, ticketNumber, entryCode };
  } catch (error) {
    logger.error('Free registration failed', error);
    return { success: false, error: 'Registration failed' };
  }
}

export async function handlePaymentWebhook(payload: any) {
  try {
    const { userId, eventId, tierId, promoCodeId, finalAmount } = payload.metadata || {};
    const paymentId: string | undefined = payload.payment_id || payload.id;

    if (!userId || !eventId) {
      logger.error('Invalid webhook metadata', payload);
      return { success: false, error: 'Invalid metadata' };
    }

    const existing = await db
      .select()
      .from(tickets)
      .where(and(eq(tickets.eventId, eventId), eq(tickets.userId, userId)))
      .limit(1);

    if (existing.length > 0) {
      return { success: true, message: 'Already processed' };
    }

    const event = await db.query.events.findFirst({
      where: eq(events.id, eventId),
    });

    if (!event) {
      return { success: false, error: 'Event not found' };
    }

    let tier: typeof ticketTiers.$inferSelect | null = null;
    if (tierId) {
      tier = await db.query.ticketTiers.findFirst({
        where: and(eq(ticketTiers.id, tierId), eq(ticketTiers.eventId, eventId)),
      }) ?? null;
      if (!tier) {
        logger.error('Payment webhook referenced an unknown ticket tier', { eventId, tierId });
        return { success: false, error: 'Ticket tier not found' };
      }
    }

    // `finalAmount` (the post-discount amount actually charged) takes
    // priority over the tier/event price — it's what the customer paid.
    const ticketPrice = finalAmount ?? (tier ? tier.price : event.price);
    const ticketNumber = `TKT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    const entryCode = generateEntryCode();
    const expiresAt = new Date(event.endDate);
    expiresAt.setHours(expiresAt.getHours() + 24);

    if (!paymentId) {
      // Without a payment id we can never match a later refund event back to
      // this purchase — log loudly so it's at least observable in production.
      logger.error('Payment webhook had no payment id — refunds for this ticket cannot be matched to an order', { eventId, userId });
    }

    await db.transaction(async (tx) => {
      await tx.insert(tickets).values({
        eventId,
        userId,
        tierId: tier?.id,
        ticketNumber,
        entryCode,
        status: 'confirmed',
        price: ticketPrice,
        expiresAt,
      });

      if (paymentId) {
        // Every paid ticket needs a matching `orders` row keyed by payment id —
        // it's the only way the refund webhook can find and reverse it later.
        await tx.insert(orders).values({
          paymentId,
          totalTickets: 1,
          totalAmount: ticketPrice,
          userId,
          eventId,
          status: 'completed',
        });
      }

      await tx
        .update(events)
        .set({ registeredCount: sql`${events.registeredCount} + 1` })
        .where(eq(events.id, eventId));

      if (tier) {
        const [updatedTier] = await tx
          .update(ticketTiers)
          .set({ registeredCount: sql`${ticketTiers.registeredCount} + 1` })
          .where(and(
            eq(ticketTiers.id, tier.id),
            or(eq(ticketTiers.capacity, -1), lt(ticketTiers.registeredCount, ticketTiers.capacity))
          ))
          .returning();

        if (!updatedTier) {
          throw new Error('Ticket tier is sold out');
        }
      }

      if (promoCodeId) {
        await incrementPromoUsage(tx, promoCodeId);
      }
    });

    revalidatePath(`/events/${eventId}`);
    revalidatePath('/tickets');

    return { success: true, ticketNumber, entryCode };
  } catch (error) {
    logger.error('Payment webhook processing failed', error);
    return { success: false, error: 'Webhook processing failed' };
  }
}
