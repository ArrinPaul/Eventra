'use server';

import { can } from '@/lib/permissions';
import { db } from '@/lib/db';
import { tickets, events, users, certificateTemplates } from '@/lib/db/schema';
import { eq, and, count, desc, isNull, sql } from 'drizzle-orm';
import { validateEventOwnership, requirePermission } from '@/lib/auth-utils';
import { certificatePersonalizedMessageFlow } from '@/lib/ai';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { sendEmail, constructCertificateEmail } from '@/core/services/email';
import { notify } from '@/lib/notify';
import { reason } from '@/lib/reason';

/**
 * Create or update a certificate template
 */
export async function upsertCertificateTemplate(data: {
  id?: string;
  eventId?: string;
  title: string;
  description?: string;
  layout: any;
  html?: string;
  isDefault?: boolean;
}) {
  const user = await requirePermission('run_events');

  if (data.eventId) {
    await validateEventOwnership(data.eventId);
  }

  if (data.id) {
    // Editing an existing template: authorise against the event it belongs to,
    // not just against whatever eventId the caller happened to send.
    const existing = await db.query.certificateTemplates.findFirst({
      where: eq(certificateTemplates.id, data.id),
    });
    if (!existing) throw reason('Certificate template not found');
    if (existing.eventId) {
      await validateEventOwnership(existing.eventId);
    } else {
      await requirePermission('manage_platform');
    }
  } else if (!data.eventId) {
    // Global (default) templates are platform-wide.
    await requirePermission('manage_platform');
  }

  try {
    if (data.id) {
      const [updated] = await db
        .update(certificateTemplates)
        .set({
          title: data.title,
          description: data.description,
          layout: data.layout,
          html: data.html,
          isDefault: can(user.role, 'manage_platform') && !!data.isDefault,
          updatedAt: new Date(),
        })
        .where(eq(certificateTemplates.id, data.id))
        .returning();
      
      revalidatePath('/organizer/certificates');
      return updated;
    } else {
      const [created] = await db
        .insert(certificateTemplates)
        .values({
          eventId: data.eventId,
          title: data.title,
          description: data.description,
          layout: data.layout,
          html: data.html,
          isDefault: can(user.role, 'manage_platform') && !!data.isDefault,
        })
        .returning();
      
      revalidatePath('/organizer/certificates');
      return created;
    }
  } catch (error) {
    console.error('upsertCertificateTemplate Error:', error);
    throw reason('Failed to save certificate template');
  }
}

/**
 * Get all templates for an event or global defaults
 */
export async function getCertificateTemplates(eventId?: string) {
  if (eventId) {
    await validateEventOwnership(eventId);
  } else {
    await requirePermission('run_events');
  }

  try {
    const conditions = [];
    if (eventId) {
      conditions.push(sql`${certificateTemplates.eventId} = ${eventId} OR ${certificateTemplates.isDefault} = true`);
    } else {
      conditions.push(eq(certificateTemplates.isDefault, true));
    }

    const result = await db
      .select()
      .from(certificateTemplates)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(certificateTemplates.createdAt));

    return result;
  } catch (error) {
    console.error('getCertificateTemplates Error:', error);
    return [];
  }
}

/**
 * Get all attendees for an event who have checked in
 */
export async function getCheckedInAttendees(eventId: string) {
  await validateEventOwnership(eventId);

  try {
    const result = await db
      .select({
        id: tickets.id,
        name: users.name,
        email: users.email,
        ticketNumber: tickets.ticketNumber,
        personalizedMessage: tickets.personalizedMessage,
      })
      .from(tickets)
      .innerJoin(users, eq(tickets.userId, users.id))
      .where(and(
        eq(tickets.eventId, eventId),
        eq(tickets.status, 'checked-in')
      ));

    return result.map(r => ({
      ...r,
      name: r.name || 'Attendee',
      status: 'pending' as const
    }));
  } catch (error) {
    console.error('getCheckedInAttendees Error:', error);
    throw reason('Could not load the guests');
  }
}

/**
 * Issue a certificate for a single ticket, generating a personalized AI message
 */
export async function issueCertificate(ticketId: string) {
  const ticketData = await db
    .select({
      ticket: tickets,
      event: events,
      user: users,
    })
    .from(tickets)
    .innerJoin(events, eq(tickets.eventId, events.id))
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (ticketData.length === 0) throw reason('Ticket not found');
  
  const { ticket, event, user } = ticketData[0];
  await validateEventOwnership(event.id);

  if (ticket.status !== 'checked-in') {
    throw reason('Attendee must be checked in to receive a certificate');
  }

  const message = await writeCertificate(ticket.id, user, event.title);
  revalidatePath(`/certificates`);
  return { success: true, message };
}

/** Certificates must not depend on the AI service, so there is a standard text when it is down. */
async function writeCertificate(ticketId: string, user: { id: string; name: string | null }, eventTitle: string) {
  const { personalizedMessage } = await certificatePersonalizedMessageFlow({ userName: user.name || 'Attendee', eventTitle })
    .catch(() => ({ personalizedMessage: '' }));
  const message = personalizedMessage || `Thank you for taking part in ${eventTitle}.`;

  await db.update(tickets).set({ personalizedMessage: message, updatedAt: new Date() }).where(eq(tickets.id, ticketId));
  await notify({
    userId: user.id,
    title: 'Your certificate is ready',
    message: `You can download your certificate for ${eventTitle}.`,
    type: 'achievement',
    link: `/certificates`
  });
  return message;
}

/**
 * Send the certificate via email (Trigger)
 */
export async function sendCertificateEmail(ticketId: string) {
  const ticketData = await db
    .select({
      ticket: tickets,
      event: events,
      user: users,
    })
    .from(tickets)
    .innerJoin(events, eq(tickets.eventId, events.id))
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (ticketData.length === 0) throw reason('Ticket not found');
  const { ticket, event, user } = ticketData[0];

  await validateEventOwnership(event.id);

  if (!ticket.personalizedMessage) {
    throw reason('Certificate not yet issued. Issue it first to generate the message.');
  }

  try {
    // Send certificate email
    if (user.email) {
      const emailContent = constructCertificateEmail(user.name || 'Attendee', event.title);
      const { success } = await sendEmail({
        to: user.email,
        subject: emailContent.subject,
        html: emailContent.html,
      });
      if (!success) throw reason('The email service refused the message');
    }

    // Create notification
    await notify({
      userId: user.id,
      title: 'Certificate Email Sent',
      message: `Your certificate for ${event.title} has been sent to your email.`,
      type: 'success',
    });

    return { success: true };
  } catch (error) {
    console.error('Send Certificate Email Error:', error);
    throw reason('Failed to send certificate email');
  }
}

/**
 * Issue certificates to checked-in attendees, 50 per call so a big event does not
 * time out. Call it again while `remaining` is above zero.
 */
export async function bulkIssueCertificates(eventId: string) {
  await validateEventOwnership(eventId);

  const pending = and(eq(tickets.eventId, eventId), eq(tickets.status, 'checked-in'), isNull(tickets.personalizedMessage));
  const batch = await db
    .select({ id: tickets.id, title: events.title, user: { id: users.id, name: users.name } })
    .from(tickets)
    .innerJoin(events, eq(tickets.eventId, events.id))
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(pending)
    .limit(50);

  let issued = 0;
  for (let i = 0; i < batch.length; i += 10) {
    const results = await Promise.allSettled(batch.slice(i, i + 10).map(({ id, user, title }) => writeCertificate(id, user, title)));
    issued += results.filter((r) => r.status === 'fulfilled').length;
  }

  const [remaining] = await db.select({ count: count() }).from(tickets).where(pending);
  revalidatePath('/organizer');
  return { success: true, count: issued, remaining: remaining.count };
}

/**
 * Fetch all certificates for the current user
 */
export async function getUserCertificates() {
  const { userId } = await auth();
  if (!userId) return [];

  try {
    const result = await db
      .select({
        id: tickets.id,
        certificateNumber: tickets.ticketNumber,
        personalizedMessage: tickets.personalizedMessage,
        issueDate: tickets.updatedAt,
        // The design the organizer saved last for this event.
        templateHtml: sql<string | null>`(select html from certificate_templates where event_id = ${events.id} order by updated_at desc limit 1)`,
        event: {
          title: events.title,
          startDate: events.startDate,
        }
      })
      .from(tickets)
      .innerJoin(events, eq(tickets.eventId, events.id))
      .where(and(
        eq(tickets.userId, userId),
        sql`${tickets.personalizedMessage} IS NOT NULL`
      ))
      .orderBy(desc(tickets.updatedAt));

    return result;
  } catch (error) {
    console.error('getUserCertificates Error:', error);
    return [];
  }
}

/**
 * Verify a certificate by its number
 */
export async function verifyCertificate(certificateNumber: string) {
  try {
    const result = await db
      .select({
        certificateNumber: tickets.ticketNumber,
        issueDate: tickets.updatedAt,
        userName: users.name,
        eventTitle: events.title,
        personalizedMessage: tickets.personalizedMessage
      })
      .from(tickets)
      .innerJoin(users, eq(tickets.userId, users.id))
      .innerJoin(events, eq(tickets.eventId, events.id))
      .where(and(
        eq(tickets.ticketNumber, certificateNumber.toUpperCase()),
        sql`${tickets.personalizedMessage} IS NOT NULL`
      ))
      .limit(1);

    if (result.length === 0) {
      return { valid: false as const };
    }

    return { 
      valid: true as const,
      ...result[0] 
    };
  } catch (error) {
    console.error('verifyCertificate Error:', error);
    return { valid: false as const };
  }
}
