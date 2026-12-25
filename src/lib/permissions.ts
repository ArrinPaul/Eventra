/**
 * Who may do what. This is the only place that turns a role into rights.
 * The checks that use it are in auth-utils.ts and always read the role from the database.
 */

/** Rights in the whole app. Any other role (attendee, student, professional...) has none of these. */
const APP_RIGHTS = {
  admin: ['manage_platform', 'run_events'],
  organizer: ['run_events'],
} as const;

export type AppPermission = 'manage_platform' | 'run_events';

export function can(role: string | null | undefined, permission: AppPermission): boolean {
  if (!role || !Object.hasOwn(APP_RIGHTS, role)) return false;
  return (APP_RIGHTS[role as keyof typeof APP_RIGHTS] as readonly string[]).includes(permission);
}

/**
 * Rights inside one event:
 * - team: open the event before it is published
 * - scan_tickets, manage_content: given to a helper one by one
 * - manage: change the event and everything in it
 * - own: delete the event and choose its team
 */
export type EventPermission = 'team' | 'scan_tickets' | 'manage_content' | 'manage' | 'own';

const EVERYTHING: EventPermission[] = ['team', 'scan_tickets', 'manage_content', 'manage', 'own'];

export function eventRights(
  user: { id: string; role: string },
  event: { organizerId: string | null; coOrganizerIds: string[] | null },
  staff?: { role: string; permissions: unknown } | null,
): Set<EventPermission> {
  if (can(user.role, 'manage_platform') || event.organizerId === user.id || event.coOrganizerIds?.includes(user.id)) return new Set(EVERYTHING);
  if (!staff) return new Set();
  if (staff.role === 'admin') return new Set(EVERYTHING.filter((right) => right !== 'own'));

  const rights = new Set<EventPermission>(['team']);
  if (staff.role === 'moderator') rights.add('manage');
  const given = Array.isArray(staff.permissions) ? staff.permissions : [];
  for (const right of ['scan_tickets', 'manage_content'] as const) if (given.includes(right)) rights.add(right);
  return rights;
}
