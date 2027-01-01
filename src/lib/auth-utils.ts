import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { events, eventStaff, tickets, users } from '@/lib/db/schema';
import { can, eventRights, type AppPermission, type EventPermission } from '@/lib/permissions';
import { eq, and, ne } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { reason } from '@/lib/reason';

const findUser = (id: string) => db.query.users.findFirst({ where: eq(users.id, id) });
type AppUser = NonNullable<Awaited<ReturnType<typeof findUser>>>;

/** What this person may do in this event. Null when the event does not exist. */
async function rightsIn(user: AppUser, eventId: string) {
  const [event, staff] = await Promise.all([
    db.query.events.findFirst({ where: eq(events.id, eventId), columns: { organizerId: true, coOrganizerIds: true } }),
    db.query.eventStaff.findFirst({ where: and(eq(eventStaff.eventId, eventId), eq(eventStaff.userId, user.id)) }),
  ]);
  return event ? eventRights(user, event, staff) : null;
}

/** On the event's team: organizer, co-organizer, any helper, or an admin. */
export async function canAccessEventManagement(userId: string, eventId: string): Promise<boolean> {
  const user = await findUser(userId);
  return !!user && !!(await rightsIn(user, eventId))?.has('team');
}

/** Events an organizer has not published, or an admin took down. */
const TEAM_ONLY = ['draft', 'suspended'];

/**
 * Drafts are visible to the event's team only. Private events are also visible
 * to people who hold a ticket. Everything else is open to anyone with the link.
 */
export async function canViewEvent(event: { id: string; status: string; visibility: string }): Promise<boolean> {
  if (!TEAM_ONLY.includes(event.status) && event.visibility !== 'private') return true;

  const { userId } = await auth();
  if (!userId) return false;
  if (await canAccessEventManagement(userId, event.id)) return true;
  if (TEAM_ONLY.includes(event.status)) return false;

  return holdsTicket(userId, event.id);
}

async function holdsTicket(userId: string, eventId: string): Promise<boolean> {
  const ticket = await db.query.tickets.findFirst({
    where: and(eq(tickets.eventId, eventId), eq(tickets.userId, userId), ne(tickets.status, 'cancelled')),
    columns: { id: true },
  });
  return !!ticket;
}

/** The live stage is for the event's team (hosts) and ticket holders. Null for anyone else. */
export async function getStageRole(userId: string, eventId: string): Promise<'host' | 'audience' | null> {
  if (await canAccessEventManagement(userId, eventId)) return 'host';
  return (await holdsTicket(userId, eventId)) ? 'audience' : null;
}

/**
 * Guard for anything that belongs to an event (discussion, agenda, gallery...).
 */
export async function requireEventView(eventId: string) {
  const event = await db.query.events.findFirst({
    where: eq(events.id, eventId),
    columns: { id: true, status: true, visibility: true },
  });
  if (!event || !(await canViewEvent(event))) throw reason('Event not found');
}

/** Signed in and not blocked. Throws otherwise. */
export async function requireAuth() {
  const { userId } = await auth();
  if (!userId) throw reason('Unauthorized: Authentication required');
  const user = await findUser(userId);
  if (!user) throw reason('Unauthorized: User profile not found');
  return user;
}

/** For server actions and routes. The rights of each role are in permissions.ts. */
export async function requirePermission(permission: AppPermission) {
  const user = await requireAuth();
  if (!can(user.role, permission)) throw reason(`Unauthorized: Insufficient permissions (Role: ${user.role})`);
  return user;
}

/** For pages: someone without the right is sent on instead of seeing an error page. */
export async function requirePermissionOrRedirect(permission: AppPermission, redirectTo = '/explore') {
  const { userId } = await auth();
  const user = userId ? await findUser(userId) : null;
  if (!user || !can(user.role, permission)) redirect(redirectTo);
  return user;
}

async function requireEventRight(eventId: string, right: EventPermission, message: string) {
  const user = await requireAuth();
  const rights = await rightsIn(user, eventId);
  if (!rights) throw reason('Event not found');
  if (!rights.has(right)) throw reason(`Unauthorized: ${message}`);
  return user;
}

/** Change the event and everything in it: organizer, co-organizers, and helpers with full access. */
export const validateEventOwnership = (eventId: string) =>
  requireEventRight(eventId, 'manage', 'You do not have ownership rights for this event');

/** Delete the event or choose its team. Helpers can never do this. */
export const requireEventOwner = (eventId: string) =>
  requireEventRight(eventId, 'own', 'Only the event organizer can do this');

/** One right that can be given to a helper. */
export const validateStaffPermission = (eventId: string, permission: 'scan_tickets' | 'manage_content') =>
  requireEventRight(eventId, permission, `Missing permission '${permission}' for this event`);
