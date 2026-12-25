/**
 * Physical Badge & Name Tag Layout Utilities
 */

export interface BadgeAttendeeData {
  id: string;
  name: string;
  email?: string;
  role: 'attendee' | 'speaker' | 'vip' | 'organizer' | 'sponsor' | 'volunteer';
  companyOrCollege?: string;
  designationOrDegree?: string;
  ticketNumber: string;
  entryCode?: string;
  qrPayload: string;
  eventTitle: string;
  eventDate: string;
  venueName?: string;
}

export const ROLE_LABELS: Record<BadgeAttendeeData['role'], string> = {
  attendee: 'Guest', speaker: 'Speaker', vip: 'VIP', organizer: 'Organizer', sponsor: 'Sponsor', volunteer: 'Volunteer',
};

/**
 * Formats full attendee subtitle (e.g. "Lead Engineer, Acme Corp")
 */
export function formatAttendeeSubtitle(designation?: string, company?: string): string {
  const parts = [designation?.trim(), company?.trim()].filter(Boolean);
  return parts.join(', ');
}
